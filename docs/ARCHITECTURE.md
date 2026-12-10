# Arquitetura do LIW (MVP)

Resumo das decisões. Escopo: `docs/LIW-escopo.md`.

- **Camadas:** UI (shadcn) → `features/*` → hooks (TanStack Query) → `data/repositories` → Supabase / Dexie. A UI nunca acessa Supabase ou Dexie direto.
- **Domínio puro** em `src/domain/` (correção, diff de palavras, agendamento, estatística): TS sem React nem Supabase, coberto por Vitest.
- **Banco:** modelo da seção 8 do escopo. Segurança por RLS com funções `security definer` (`is_folder_member`, `is_folder_owner`, `can_create_in`). Convite aceito via RPC `accept_invite(token)`. `card_progress` criado sob demanda.
- **Offline (Fase 6):** leitura do Dexie com atualização em segundo plano; `reviews` e `card_progress` entram em outbox e sincronizam ao reconectar (UUID no cliente = idempotente; última resposta vence). Edição de conteúdo offline é fora do escopo.

## Decisões confirmadas

1. "Longo prazo" reposiciona o card no fim da fila da sessão; se a sessão acabar antes, fica com `due_at = agora` e aparece na próxima.
2. Curto prazo (3 min) que não venceu ao sair da sessão volta normalmente na próxima sessão de Revisão.
3. Link de convite reutilizável, expira em 7 dias, pode ser revogado.
4. TanStack Query liberado por cima dos repositories.
5. Remoção de membro ou exclusão de pasta apaga o progresso em cascata (`ON DELETE CASCADE`).

## Hospedagem gratuita

Cloudflare Pages (frontend) + Supabase Free + GitHub Actions (CI). O Supabase Free pausa o projeto após cerca de 1 semana sem atividade e limita os e-mails de autenticação por hora.
