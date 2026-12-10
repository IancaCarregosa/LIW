# Testes de banco (RLS e importação)

Sobem um Postgres temporário, simulam o Supabase (roles e `auth.uid()`), aplicam as migrations e verificam as regras de permissão.

```bash
pip install pgserver psycopg2-binary
python tests/db/rls_test.py
```
