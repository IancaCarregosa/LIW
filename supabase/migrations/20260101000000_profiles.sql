-- Fase 1: perfis de usuário.
-- As demais tabelas (folders, subjects, cards...) entram na Fase 2 em diante.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '' check (char_length(name) <= 80),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Cada usuário lê e edita apenas o próprio perfil.
-- (Na Fase 5, será adicionada leitura do nome de colegas de pasta.)
create policy "profiles_select_own" on public.profiles
  for select to authenticated
  using (id = auth.uid());

create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- Não há policy de INSERT/DELETE: o perfil é criado pelo trigger abaixo
-- e removido em cascata junto com o usuário.

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, name)
  values (new.id, coalesce(nullif(trim(new.raw_user_meta_data ->> 'name'), ''), ''));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
