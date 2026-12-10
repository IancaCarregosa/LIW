# LIW

PWA de flashcards para estudo por repetição. Escopo completo em `docs/LIW-escopo.md`; arquitetura em `docs/ARCHITECTURE.md`.

## Rodando localmente

```bash
npm install
cp .env.example .env   # preencha com a URL e a chave anon do seu projeto Supabase
npm run dev
```

## Supabase (gratuito)

1. Crie um projeto em https://supabase.com.
2. No SQL Editor, rode os arquivos de `supabase/migrations/` em ordem (um por vez, do mais antigo ao mais novo).
3. Em **Authentication → URL Configuration**, defina a *Site URL* (ex.: `http://localhost:5173`) e adicione `http://localhost:5173/redefinir-senha` e a URL de produção em *Redirect URLs*.
4. Copie *Project URL* e a chave *anon public* (Settings → API) para o `.env`.

## Scripts

| Comando | O que faz |
| --- | --- |
| `npm run dev` | servidor de desenvolvimento |
| `npm run build` | typecheck + build de produção |
| `npm run typecheck` | TypeScript estrito |
| `npm run lint` | oxlint |
| `npm test` | Vitest |
| `python tests/db/rls_test.py` | testa RLS e importação num Postgres temporário (ver `tests/db/README.md`) |

## Convenções

- Interface em pt-BR; código em inglês.
- A UI nunca acessa Supabase/Dexie direto: use `src/data/repositories/`.
- Regras de negócio puras ficam em `src/domain/`.
