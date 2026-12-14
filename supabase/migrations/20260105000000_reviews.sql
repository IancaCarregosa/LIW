-- Fase 4: histórico de respostas (reviews) e agendamento individual (card_progress).

create table public.reviews (
  -- UUID gerado no cliente: reenviar a mesma resposta não duplica (idempotência).
  id uuid primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  card_id uuid not null references public.cards (id) on delete cascade,
  result text not null check (result in ('correct', 'partial', 'wrong')),
  typed_answer text check (typed_answer is null or char_length(typed_answer) <= 4000),
  answered_at timestamptz not null
);
create index reviews_user_card_idx on public.reviews (user_id, card_id);

-- Card sem linha aqui é "novo". A linha é criada na primeira resposta.
create table public.card_progress (
  user_id uuid not null references public.profiles (id) on delete cascade,
  card_id uuid not null references public.cards (id) on delete cascade,
  due_at timestamptz not null,
  suspended boolean not null default false,
  last_answered_at timestamptz not null,
  primary key (user_id, card_id)
);
create index card_progress_user_due_idx on public.card_progress (user_id, due_at);

create function public.folder_of_card(p_card_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select s.folder_id
  from public.cards c
  join public.subjects s on s.id = c.subject_id
  where c.id = p_card_id
$$;

revoke execute on function public.folder_of_card(uuid) from public, anon;
grant execute on function public.folder_of_card(uuid) to authenticated;

alter table public.reviews enable row level security;
alter table public.card_progress enable row level security;

-- Cada usuário só enxerga e grava o próprio progresso, e só de pastas das quais é membro.
create policy reviews_select_own on public.reviews
  for select to authenticated
  using (user_id = auth.uid());

create policy reviews_insert_own on public.reviews
  for insert to authenticated
  with check (user_id = auth.uid() and public.is_folder_member(public.folder_of_card(card_id)));

create policy card_progress_select_own on public.card_progress
  for select to authenticated
  using (user_id = auth.uid());

create policy card_progress_insert_own on public.card_progress
  for insert to authenticated
  with check (user_id = auth.uid() and public.is_folder_member(public.folder_of_card(card_id)));

create policy card_progress_update_own on public.card_progress
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.is_folder_member(public.folder_of_card(card_id)));

grant select, insert on public.reviews to authenticated;
grant select, insert, update on public.card_progress to authenticated;

-- Registra uma resposta e aplica o agendamento, em uma única transação.
--   p_schedule: 'short' (3 min), 'long' (volta ao fim da fila; vence já) ou 'none' (sai da revisão).
-- Idempotente por p_review_id. Em conflito de progresso, a resposta mais recente (answered_at) vence.
create function public.record_review(
  p_review_id uuid,
  p_card_id uuid,
  p_result text,
  p_typed_answer text,
  p_answered_at timestamptz,
  p_schedule text
)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_due timestamptz;
begin
  if v_user is null then
    raise exception 'review_unauthenticated' using errcode = '42501';
  end if;
  if p_result not in ('correct', 'partial', 'wrong') then
    raise exception 'review_invalid_result';
  end if;
  if p_schedule not in ('short', 'long', 'none') then
    raise exception 'review_invalid_schedule';
  end if;
  if p_answered_at > now() + interval '1 day' then
    raise exception 'review_invalid_date';
  end if;
  if not public.is_folder_member(public.folder_of_card(p_card_id)) then
    raise exception 'review_forbidden' using errcode = '42501';
  end if;

  insert into public.reviews (id, user_id, card_id, result, typed_answer, answered_at)
  values (p_review_id, v_user, p_card_id, p_result, p_typed_answer, p_answered_at)
  on conflict (id) do nothing;

  if not found then
    return; -- já registrada antes (reenvio)
  end if;

  v_due := case p_schedule when 'short' then p_answered_at + interval '3 minutes' else p_answered_at end;

  insert into public.card_progress (user_id, card_id, due_at, suspended, last_answered_at)
  values (v_user, p_card_id, v_due, p_schedule = 'none', p_answered_at)
  on conflict (user_id, card_id) do update
    set due_at = excluded.due_at,
        suspended = excluded.suspended,
        last_answered_at = excluded.last_answered_at
    where public.card_progress.last_answered_at <= excluded.last_answered_at;
end;
$$;

revoke execute on function public.record_review(uuid, uuid, text, text, timestamptz, text) from public, anon;
grant execute on function public.record_review(uuid, uuid, text, text, timestamptz, text) to authenticated;