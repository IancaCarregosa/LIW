-- Privilégios de tabela para a Data API (PostgREST).
-- Projetos novos do Supabase não concedem acesso às tabelas do schema public por padrão:
-- sem estes GRANTs, o app recebe 403 "permission denied" antes mesmo de a RLS ser avaliada.
-- A RLS continua sendo a regra de acesso real; o GRANT só libera a porta.
-- O papel anon não recebe nada: o app só funciona autenticado.

grant usage on schema public to authenticated;

grant select, update on public.profiles to authenticated;

grant select, insert, update, delete on public.folders to authenticated;
grant select, insert, update, delete on public.subjects to authenticated;
grant select, insert, update, delete on public.cards to authenticated;

-- Só leitura: entradas e saídas de membros passam por funções security definer
-- (trigger do dono agora, accept_invite na Fase 5).
grant select on public.folder_members to authenticated;