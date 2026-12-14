import os, pgserver, psycopg2, glob, json, sys
srv = pgserver.get_server('/tmp/liw-pgdata', cleanup_mode='delete')
uri = srv.get_uri()
conn = psycopg2.connect(uri); conn.autocommit = True
cur = conn.cursor()

cur.execute("""
create role anon nologin; create role authenticated nologin;
create schema auth;
create table auth.users (id uuid primary key, raw_user_meta_data jsonb);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to authenticated, anon;
grant execute on function auth.uid() to authenticated, anon;
grant usage on schema public to authenticated, anon;
-- Sem grants automáticos em tabelas: projetos novos do Supabase não expõem tabelas por padrão.
alter default privileges in schema public grant execute on functions to public;
""")
for f in sorted(glob.glob(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'supabase', 'migrations', '*.sql'))):
    cur.execute(open(f).read())
    print('migration ok:', f.split('/')[-1])

A='00000000-0000-0000-0000-00000000000a'  # dono
G='00000000-0000-0000-0000-00000000000b'  # convidado com criação
N='00000000-0000-0000-0000-00000000000c'  # convidado sem criação
X='00000000-0000-0000-0000-00000000000d'  # estranho
for u,n in [(A,'Ana'),(G,'Gui'),(N,'Nando'),(X,'Xis')]:
    cur.execute("insert into auth.users values (%s, %s)", (u, json.dumps({'name': n})))

fails=[]
def as_user(u, sql, params=None, expect_error=None, label=''):
    c = conn.cursor()
    c.execute("begin")
    c.execute("set local role authenticated")
    c.execute("select set_config('request.jwt.claim.sub', %s, true)", (u,))
    try:
        c.execute(sql, params)
        res = c.fetchall() if c.description else None
        c.execute("commit")
        ok = expect_error is None
        if not ok: fails.append(f'FALHOU (esperava erro {expect_error}): {label}')
        print(('OK   ' if ok else 'FAIL '), label)
        return res
    except Exception as e:
        c.execute("rollback")
        msg = str(e).strip().splitlines()[0]
        ok = expect_error is not None and expect_error in msg
        if not ok: fails.append(f'FALHOU: {label} -> {msg}')
        print(('OK   ' if ok else 'FAIL '), label, '->', msg)
        return None

# dono cria pasta (INSERT ... RETURNING com RLS)
r = as_user(A, "insert into folders (owner_id, name) values (%s,'Bio') returning id", (A,), label='dono cria pasta')
F = r[0][0]
# membros: convidados (Fase 5 fará via accept_invite; aqui inserimos como superuser)
cur.execute("insert into folder_members values (%s,%s,true),(%s,%s,false)", (F,G,F,N))
as_user(A, "insert into folders (owner_id, name) values (%s,'x')", (G,), expect_error='row-level security', label='não cria pasta em nome de outro')
as_user(A, "select 1 from folder_members where folder_id=%s and user_id=%s and can_create", (F,A), label='dono virou membro (trigger)')
r = as_user(X, "select count(*) from folders", label='estranho não vê pastas'); assert r[0][0]==0, r
r = as_user(G, "select count(*) from folders", label='convidado vê a pasta'); assert r[0][0]==1, r
as_user(G, "update folders set name='h' where id=%s returning id", (F,), label='convidado não renomeia (0 linhas)')
r = as_user(G, "with u as (update folders set name='h' where id=%s returning 1) select count(*) from u", (F,)); assert r[0][0]==0
as_user(G, "insert into subjects (folder_id,name) values (%s,'S')", (F,), expect_error='row-level security', label='convidado não cria assunto')
r = as_user(A, "insert into subjects (folder_id,name) values (%s,'Citologia') returning id", (F,), label='dono cria assunto'); S=r[0][0]
as_user(A, "insert into subjects (folder_id,name) values (%s,'  CITOLOGIA ')", (F,), expect_error='subjects_folder_name_uidx', label='assunto duplicado (case/espaços)')

tf = json.dumps({'correct': True})
mc = lambda: json.dumps({'options':[{'id':'1','text':'a','correct':True},{'id':'2','text':'b','correct':False}]})
ins = "insert into cards (subject_id, author_id, type, prompt, answer) values (%s,%s,%s,%s,%s::jsonb) returning id"
r = as_user(A, ins, (S,A,'true_false','p1',tf), label='dono cria card'); C_A=r[0][0]
r = as_user(G, ins, (S,G,'multiple_choice','p2',mc()), label='convidado c/ criação cria card'); C_G=r[0][0]
as_user(N, ins, (S,N,'true_false','p3',tf), expect_error='row-level security', label='convidado sem criação NÃO cria card')
as_user(G, ins, (S,A,'true_false','p3',tf), expect_error='row-level security', label='não cria card em nome de outro')
as_user(X, ins, (S,X,'true_false','p3',tf), expect_error='row-level security', label='estranho NÃO cria card')
as_user(A, ins, (S,A,'multiple_choice','p',json.dumps({'options':[{'id':'1','text':'a','correct':False},{'id':'2','text':'b','correct':False}]})), expect_error='cards_answer_valid', label='MC sem correta é rejeitada')
as_user(A, ins, (S,A,'multiple_choice','p',json.dumps({'options':[{'id':'1','text':'a','correct':True}]})), expect_error='cards_answer_valid', label='MC com 1 alternativa rejeitada')
as_user(A, ins, (S,A,'written','p',json.dumps({'text':'  '})), expect_error='cards_answer_valid', label='dissertativa vazia rejeitada')
as_user(A, ins, (S,A,'true_false','p',json.dumps({'correct':'sim'})), expect_error='cards_answer_valid', label='V/F com valor não booleano rejeitada')

cnt = lambda u, sql, p: as_user(u, "with u as ("+sql+" returning 1) select count(*) from u", p)[0][0]
assert cnt(G, "update cards set prompt='z' where id=%s", (C_G,))==1
print('OK   convidado edita o próprio card')
assert cnt(G, "update cards set prompt='z' where id=%s", (C_A,))==0
print('OK   convidado NÃO edita card do dono')
assert cnt(N, "update cards set prompt='z' where id=%s", (C_G,))==0
print('OK   convidado sem criação NÃO edita')
assert cnt(A, "update cards set prompt='z' where id=%s", (C_G,))==1
print('OK   dono edita card de outro')
as_user(A, "update cards set author_id=%s where id=%s", (A,C_G), expect_error='card_author_immutable', label='autor imutável')
assert cnt(N, "delete from cards where id=%s", (C_G,))==0 and cnt(G, "delete from cards where id=%s", (C_A,))==0
print('OK   exclusão negada para quem não pode')
r = as_user(N, "select count(*) from cards", label='convidado sem criação lê cards'); assert r[0][0]==2
r = as_user(X, "select count(*) from cards", label='estranho não lê cards'); assert r[0][0]==0
as_user(X, "select count(*) from subjects", label='estranho não lê assuntos')

# outra pasta do dono: não mover card entre pastas
r = as_user(A, "insert into folders (owner_id,name) values (%s,'Outra') returning id", (A,)); F2=r[0][0]
r = as_user(A, "insert into subjects (folder_id,name) values (%s,'Z') returning id", (F2,)); S2=r[0][0]
as_user(A, "update cards set subject_id=%s where id=%s", (S2,C_A), expect_error='card_cannot_change_folder', label='não move card para outra pasta')

# ---------- importação ----------
imp = "select import_cards(%s, %s::jsonb)"
item = lambda **k: {**{'subject':'citologia','type':'true_false','prompt':'Q','correct':True}, **k}
as_user(N, imp, (F, json.dumps([item()])), expect_error='import_forbidden', label='import: sem permissão de criar')
as_user(X, imp, (F, json.dumps([item()])), expect_error='import_forbidden', label='import: estranho')
as_user(G, imp, (F, json.dumps([item(subject='Novo')])), expect_error='import_subject_missing:Novo', label='import: convidado NÃO cria assunto')
r = as_user(G, imp, (F, json.dumps([item(subject='  CITOLOGIA')])), label='import: convidado em assunto existente (case/espaços)'); assert r[0][0]==1
r = as_user(A, imp, (F, json.dumps([item(subject='Genética  básica'), item(subject='genética BÁSICA', type='written', answer='x', correct=None),
     item(type='multiple_choice', options=[{'text':'a','correct':True},{'text':'b','correct':False}])])), label='import: dono cria assunto e 3 cards'); assert r[0][0]==3
r = as_user(A, "select count(*) from subjects where folder_id=%s", (F,)); assert r[0][0]==2, r
as_user(A, imp, (F, json.dumps([item(), item(prompt='')])), expect_error='import_invalid_item:2', label='import: item inválido')
as_user(A, imp, (F, json.dumps([item(type='multiple_choice', options=[{'text':'a','correct':False},{'text':'b','correct':False}])])), expect_error='import_invalid_item:1', label='import: MC sem correta')
as_user(A, imp, (F, json.dumps([item()]*101)), expect_error='import_too_many', label='import: >100')
as_user(A, imp, (F, json.dumps([])), expect_error='import_empty', label='import: vazio')
as_user(A, imp, (F, json.dumps({'cards':[]})), expect_error='import_invalid_format', label='import: não é array')
# atomicidade: 2 válidos + 1 inválido => nada entra e nenhum assunto novo
before = as_user(A, "select (select count(*) from cards),(select count(*) from subjects)")[0]
as_user(A, imp, (F, json.dumps([item(subject='Atomico'), item(subject='Atomico2'), item(prompt='  ')])), expect_error='import_invalid_item:3', label='import: item inválido no fim')
after = as_user(A, "select (select count(*) from cards),(select count(*) from subjects)")[0]
assert before==after, (before, after)
print('OK   atomicidade: nada foi gravado', before, after)
# autor
r = as_user(A, "select count(*) from cards where author_id=%s and prompt='Q'", (G,)); assert r[0][0]==1
print('OK   autor da importação = quem importou')

# ---------- revisões e progresso (Fase 4) ----------
import uuid, datetime as dt
T0 = dt.datetime(2026, 1, 1, 12, 0, tzinfo=dt.timezone.utc)
rec = "select record_review(%s::uuid, %s::uuid, %s, %s, %s::timestamptz, %s)"
def prog(u, card):
    r = as_user(u, "select due_at, suspended from card_progress where card_id=%s", (card,))
    return r[0] if r else None

r1 = str(uuid.uuid4())
as_user(N, rec, (r1, C_A, 'wrong', None, T0.isoformat(), 'short'), label='convidado SEM criação pode estudar e registrar')
d, susp = prog(N, C_A)
assert d == T0 + dt.timedelta(minutes=3) and susp is False, (d, susp)
print('OK   curto prazo: due_at = resposta + 3 min')
as_user(N, rec, (r1, C_A, 'correct', 'x', (T0 + dt.timedelta(hours=1)).isoformat(), 'none'), label='reenvio com mesmo id é ignorado')
d, susp = prog(N, C_A); assert d == T0 + dt.timedelta(minutes=3) and susp is False
r = as_user(N, "select count(*) from reviews where card_id=%s", (C_A,)); assert r[0][0]==1
print('OK   idempotência: 1 review, progresso intocado')

T1 = T0 + dt.timedelta(minutes=10)
as_user(N, rec, (str(uuid.uuid4()), C_A, 'correct', None, T1.isoformat(), 'long'), label='longo prazo')
d, susp = prog(N, C_A); assert d == T1 and susp is False
print('OK   longo prazo: vence na hora da resposta')
as_user(N, rec, (str(uuid.uuid4()), C_A, 'wrong', None, (T0 - dt.timedelta(minutes=5)).isoformat(), 'none'), label='resposta mais antiga entra no histórico')
d, susp = prog(N, C_A); assert d == T1 and susp is False
print('OK   resposta mais antiga NÃO sobrescreve o progresso (última vence)')
r = as_user(N, "select count(*) from reviews where card_id=%s", (C_A,)); assert r[0][0]==3
as_user(N, rec, (str(uuid.uuid4()), C_A, 'partial', 'texto', (T1 + dt.timedelta(minutes=1)).isoformat(), 'none'), label='não revisar')
d, susp = prog(N, C_A); assert susp is True
print('OK   não revisar: suspended = true')

# isolamento entre usuários
as_user(G, rec, (str(uuid.uuid4()), C_A, 'correct', None, T0.isoformat(), 'long'), label='outro membro registra o próprio progresso')
r = as_user(G, "select count(*) from card_progress", ); assert r[0][0]==1
r = as_user(N, "select count(*) from card_progress", ); assert r[0][0]==1
r = as_user(A, "select count(*) from card_progress", ); assert r[0][0]==0
r = as_user(G, "select count(*) from reviews where user_id=%s", (N,)); assert r[0][0]==0
print('OK   progresso de um usuário é invisível para os outros (inclusive o dono)')
cnt2 = lambda u, sql, p: as_user(u, "with u as ("+sql+" returning 1) select count(*) from u", p)[0][0]
assert cnt2(G, "update card_progress set suspended=true where user_id=%s", (N,))==0
print('OK   não altera progresso alheio')
assert cnt2(N, "update card_progress set suspended=false, due_at=now() where card_id=%s", (C_A,))==1
d, susp = prog(N, C_A); assert susp is False
print('OK   restaurar para a revisão (update do próprio progresso)')

# bloqueios
as_user(X, rec, (str(uuid.uuid4()), C_A, 'correct', None, T0.isoformat(), 'long'), expect_error='review_forbidden', label='estranho NÃO registra revisão')
as_user(X, "insert into reviews values (%s,%s,%s,'correct',null,now())", (str(uuid.uuid4()), X, C_A), expect_error='row-level security', label='estranho NÃO insere review direto')
as_user(G, "insert into reviews values (%s,%s,%s,'correct',null,now())", (str(uuid.uuid4()), N, C_A), expect_error='row-level security', label='não insere review em nome de outro')
as_user(X, "insert into card_progress values (%s,%s,now(),false,now())", (X, C_A), expect_error='row-level security', label='estranho NÃO cria progresso direto')
as_user(G, rec, (str(uuid.uuid4()), C_A, 'ok', None, T0.isoformat(), 'long'), expect_error='review_invalid_result', label='resultado inválido')
as_user(G, rec, (str(uuid.uuid4()), C_A, 'correct', None, T0.isoformat(), 'amanha'), expect_error='review_invalid_schedule', label='agendamento inválido')
as_user(G, rec, (str(uuid.uuid4()), C_A, 'correct', None, (dt.datetime.now(dt.timezone.utc) + dt.timedelta(days=3)).isoformat(), 'long'), expect_error='review_invalid_date', label='data no futuro')
as_user(G, "delete from reviews", expect_error='permission denied', label='histórico não pode ser apagado pelo cliente')

# cascata
cur.execute("delete from folders where id=%s", (F,))
cur.execute("select (select count(*) from cards),(select count(*) from subjects where folder_id=%s),(select count(*) from folder_members where folder_id=%s)", (F,F))
print('cascata:', cur.fetchone())
cur.execute('select (select count(*) from reviews),(select count(*) from card_progress)')
assert cur.fetchone()==(0,0), 'reviews/progress deveriam cascatear'
print('OK   cascata apaga reviews e progresso')
print('\nFALHAS:' if fails else '\nTODOS OS TESTES PASSARAM'); [print(' ',f) for f in fails]
sys.exit(1 if fails else 0)