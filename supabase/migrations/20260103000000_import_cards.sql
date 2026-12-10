-- Importação em lote (escopo 4.10). SECURITY INVOKER: a RLS continua valendo.
-- Entrada: array JSON no formato do arquivo de importação (versão 1).
-- Ou entra tudo, ou nada (uma função = uma transação).

create function public.import_cards(p_folder_id uuid, p_cards jsonb)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_is_owner boolean;
  v_total int;
  v_i int;
  v_item jsonb;
  v_type text;
  v_prompt text;
  v_subject text;
  v_subject_id uuid;
  v_answer jsonb;
  v_expl text;
  v_inserted int := 0;
begin
  if v_user is null then
    raise exception 'import_unauthenticated' using errcode = '42501';
  end if;
  if not public.can_create_in(p_folder_id) then
    raise exception 'import_forbidden' using errcode = '42501';
  end if;
  v_is_owner := public.is_folder_owner(p_folder_id);

  if p_cards is null or coalesce(jsonb_typeof(p_cards), '') <> 'array' then
    raise exception 'import_invalid_format';
  end if;
  v_total := jsonb_array_length(p_cards);
  if v_total = 0 then
    raise exception 'import_empty';
  end if;
  if v_total > 100 then
    raise exception 'import_too_many';
  end if;

  for v_i in 0 .. v_total - 1 loop
    v_item := p_cards -> v_i;
    if coalesce(jsonb_typeof(v_item), '') <> 'object' then
      raise exception 'import_invalid_item:%', v_i + 1;
    end if;

    v_type := v_item ->> 'type';
    v_prompt := v_item ->> 'prompt';
    v_subject := regexp_replace(btrim(coalesce(v_item ->> 'subject', '')), '\s+', ' ', 'g');
    v_expl := nullif(btrim(coalesce(v_item ->> 'explanation', '')), '');

    if char_length(v_subject) not between 1 and 80
       or coalesce(jsonb_typeof(v_item -> 'subject'), '') <> 'string'
       or coalesce(jsonb_typeof(v_item -> 'prompt'), '') <> 'string'
       or char_length(btrim(v_prompt)) not between 1 and 2000
       or (v_expl is not null and char_length(v_expl) > 2000) then
      raise exception 'import_invalid_item:%', v_i + 1;
    end if;

    if v_type = 'true_false' then
      v_answer := jsonb_build_object('correct', v_item -> 'correct');
    elsif v_type = 'written' then
      v_answer := jsonb_build_object('text', btrim(coalesce(v_item ->> 'answer', '')));
    elsif v_type = 'multiple_choice' then
      if coalesce(jsonb_typeof(v_item -> 'options'), '') <> 'array' then
        raise exception 'import_invalid_item:%', v_i + 1;
      end if;
      select jsonb_build_object('options', coalesce(jsonb_agg(
               jsonb_build_object(
                 'id', o.ord::text,
                 'text', btrim(coalesce(o.v ->> 'text', '')),
                 'correct', o.v -> 'correct'
               ) order by o.ord), '[]'::jsonb))
        into v_answer
        from jsonb_array_elements(v_item -> 'options') with ordinality as o(v, ord)
        where coalesce(jsonb_typeof(o.v), '') = 'object';
    else
      raise exception 'import_invalid_item:%', v_i + 1;
    end if;

    if not public.card_answer_is_valid(v_type, v_answer) then
      raise exception 'import_invalid_item:%', v_i + 1;
    end if;

    select id into v_subject_id
      from public.subjects
      where folder_id = p_folder_id and public.norm_text(name) = public.norm_text(v_subject);

    if v_subject_id is null then
      if not v_is_owner then
        raise exception 'import_subject_missing:%', v_subject;
      end if;
      insert into public.subjects (folder_id, name)
      values (p_folder_id, v_subject)
      returning id into v_subject_id;
    end if;

    insert into public.cards (subject_id, author_id, type, prompt, answer, explanation)
    values (v_subject_id, v_user, v_type, btrim(v_prompt), v_answer, v_expl);
    v_inserted := v_inserted + 1;
  end loop;

  return v_inserted;
end;
$$;

revoke execute on function public.import_cards(uuid, jsonb) from public, anon;
grant execute on function public.import_cards(uuid, jsonb) to authenticated;
