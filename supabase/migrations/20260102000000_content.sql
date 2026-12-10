-- Fase 2: pastas, assuntos, perguntas e membros, com RLS.

-- ---------- utilitários ----------
create function public.norm_text(t text)
returns text
language sql
immutable
set search_path = ''
as $$ select lower(regexp_replace(btrim(t), '\s+', ' ', 'g')) $$;

-- ---------- tabelas ----------
create table public.folders (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  color text not null default '#6366f1' check (color ~ '^#[0-9a-fA-F]{6}$'),
  created_at timestamptz not null default now()
);
create index folders_owner_idx on public.folders (owner_id);

create table public.folder_members (
  folder_id uuid not null references public.folders (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  can_create boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (folder_id, user_id)
);
create index folder_members_user_idx on public.folder_members (user_id);

create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  folder_id uuid not null references public.folders (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  created_at timestamptz not null default now()
);
create unique index subjects_folder_name_uidx on public.subjects (folder_id, public.norm_text(name));

-- Validação do gabarito por tipo (também usada pela RPC de importação).
create function public.card_answer_is_valid(card_type text, answer jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  opts jsonb;
  n int;
begin
  if answer is null or coalesce(jsonb_typeof(answer), '') <> 'object' then
    return false;
  end if;

  if card_type = 'true_false' then
    return coalesce(jsonb_typeof(answer -> 'correct'), '') = 'boolean';

  elsif card_type = 'written' then
    return coalesce(jsonb_typeof(answer -> 'text'), '') = 'string'
      and char_length(btrim(answer ->> 'text')) between 1 and 4000;

  elsif card_type = 'multiple_choice' then
    opts := answer -> 'options';
    if coalesce(jsonb_typeof(opts), '') <> 'array' then
      return false;
    end if;
    n := jsonb_array_length(opts);
    if n < 2 or n > 6 then
      return false;
    end if;
    if exists (
      select 1 from jsonb_array_elements(opts) as o(v)
      where coalesce(jsonb_typeof(o.v), '') <> 'object'
         or coalesce(jsonb_typeof(o.v -> 'id'), '') <> 'string'
         or coalesce(jsonb_typeof(o.v -> 'text'), '') <> 'string'
         or char_length(btrim(coalesce(o.v ->> 'text', ''))) not between 1 and 500
         or coalesce(jsonb_typeof(o.v -> 'correct'), '') <> 'boolean'
    ) then
      return false;
    end if;
    return exists (
      select 1 from jsonb_array_elements(opts) as o(v) where (o.v ->> 'correct')::boolean
    );
  end if;

  return false;
end;
$$;

create table public.cards (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects (id) on delete cascade,
  author_id uuid references public.profiles (id) on delete set null,
  type text not null check (type in ('true_false', 'multiple_choice', 'written')),
  prompt text not null check (char_length(btrim(prompt)) between 1 and 2000),
  answer jsonb not null,
  explanation text check (explanation is null or char_length(explanation) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint cards_answer_valid check (public.card_answer_is_valid(type, answer))
);
create index cards_subject_idx on public.cards (subject_id);

-- ---------- funções auxiliares (security definer evita recursão de RLS) ----------
create function public.folder_of_subject(p_subject_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$ select folder_id from public.subjects where id = p_subject_id $$;

create function public.is_folder_owner(p_folder_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.folders where id = p_folder_id and owner_id = auth.uid()
  )
$$;

create function public.is_folder_member(p_folder_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.folder_members where folder_id = p_folder_id and user_id = auth.uid()
  )
$$;

create function public.can_create_in(p_folder_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_folder_owner(p_folder_id)
    or exists (
      select 1 from public.folder_members
      where folder_id = p_folder_id and user_id = auth.uid() and can_create
    )
$$;

revoke execute on function
  public.folder_of_subject(uuid), public.is_folder_owner(uuid),
  public.is_folder_member(uuid), public.can_create_in(uuid)
  from public, anon;
grant execute on function
  public.folder_of_subject(uuid), public.is_folder_owner(uuid),
  public.is_folder_member(uuid), public.can_create_in(uuid)
  to authenticated;

-- ---------- triggers ----------
-- O dono entra em folder_members automaticamente.
create function public.handle_new_folder()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.folder_members (folder_id, user_id, can_create)
  values (new.id, new.owner_id, true);
  return new;
end;
$$;

create trigger on_folder_created
  after insert on public.folders
  for each row execute function public.handle_new_folder();

-- Autor é imutável; a pergunta só muda de assunto dentro da mesma pasta.
create function public.cards_before_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.author_id is distinct from old.author_id then
    raise exception 'card_author_immutable' using errcode = '42501';
  end if;
  if new.subject_id <> old.subject_id
     and public.folder_of_subject(new.subject_id) is distinct from public.folder_of_subject(old.subject_id) then
    raise exception 'card_cannot_change_folder' using errcode = '42501';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create trigger cards_before_update
  before update on public.cards
  for each row execute function public.cards_before_update();

-- ---------- RLS ----------
alter table public.folders enable row level security;
alter table public.folder_members enable row level security;
alter table public.subjects enable row level security;
alter table public.cards enable row level security;

-- folders (owner_id na leitura: o INSERT ... RETURNING roda antes do trigger do membro)
create policy folders_select on public.folders
  for select to authenticated
  using (owner_id = auth.uid() or public.is_folder_member(id));

create policy folders_insert on public.folders
  for insert to authenticated
  with check (owner_id = auth.uid());

create policy folders_update on public.folders
  for update to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

create policy folders_delete on public.folders
  for delete to authenticated
  using (owner_id = auth.uid());

-- folder_members: leitura própria ou pelo dono. Escrita só por funções
-- security definer (trigger acima; aceitar convite na Fase 5).
create policy folder_members_select on public.folder_members
  for select to authenticated
  using (user_id = auth.uid() or public.is_folder_owner(folder_id));

-- subjects
create policy subjects_select on public.subjects
  for select to authenticated
  using (public.is_folder_member(folder_id));

create policy subjects_insert on public.subjects
  for insert to authenticated
  with check (public.is_folder_owner(folder_id));

create policy subjects_update on public.subjects
  for update to authenticated
  using (public.is_folder_owner(folder_id))
  with check (public.is_folder_owner(folder_id));

create policy subjects_delete on public.subjects
  for delete to authenticated
  using (public.is_folder_owner(folder_id));

-- cards
create policy cards_select on public.cards
  for select to authenticated
  using (public.is_folder_member(public.folder_of_subject(subject_id)));

create policy cards_insert on public.cards
  for insert to authenticated
  with check (
    author_id = auth.uid()
    and public.can_create_in(public.folder_of_subject(subject_id))
  );

create policy cards_update on public.cards
  for update to authenticated
  using (
    public.is_folder_owner(public.folder_of_subject(subject_id))
    or (author_id = auth.uid() and public.can_create_in(public.folder_of_subject(subject_id)))
  )
  with check (
    public.is_folder_owner(public.folder_of_subject(subject_id))
    or (author_id = auth.uid() and public.can_create_in(public.folder_of_subject(subject_id)))
  );

create policy cards_delete on public.cards
  for delete to authenticated
  using (
    public.is_folder_owner(public.folder_of_subject(subject_id))
    or (author_id = auth.uid() and public.can_create_in(public.folder_of_subject(subject_id)))
  );
