# .md

# LIW: escopo do MVP

PWA de flashcards para estudo por repetição, inspirado no AnkiDroid, com um layout mais atrativo.

> Itens marcados com **[proposta]** são decisões sugeridas e podem ser alteradas.
> 

## 1. Instruções para o Claude

- Siga este documento como fonte da verdade. Se algo for ambíguo ou conflitante, pergunte antes de implementar.
- Implemente uma fase por vez (seção 11) e valide os critérios de aceite antes de avançar.
- Não implemente itens listados em "Fora do MVP".
- Interface em português do Brasil. **[proposta]** Código (variáveis, tabelas, arquivos) em inglês.
- TypeScript em modo `strict`, sem `any`.

## 2. Stack

| Camada | Escolha |
| --- | --- |
| Frontend | React + TypeScript |
| Componentes | shadcn/ui (com Tailwind CSS) |
| Build | Vite + vite-plugin-pwa |
| Rotas | React Router |
| Backend | Supabase (autenticação, Postgres, Row Level Security) |
| Offline **[proposta]** | IndexedDB (Dexie) |
| Testes **[proposta]** | Vitest + Testing Library |

O backend é necessário porque o compartilhamento entre usuários exige contas e dados centralizados.

## 3. Conceitos

- **Pasta:** conjunto de flashcards de uma matéria (ex.: Biologia).
- **Assunto:** tema dentro da pasta (ex.: Citologia). Cada pergunta pertence a exatamente um assunto.
- **Pergunta (card):** enunciado, tipo, gabarito e explicação opcional.
- **Dono:** quem criou a pasta.
- **Convidado:** quem recebeu acesso à pasta.

## 4. Funcionalidades do MVP

### 4.1 Conta

- Cadastro, login, logout e recuperação de senha por e-mail.

### 4.2 Pastas e assuntos

- Criar, editar e excluir pastas.
- Criar, editar e excluir assuntos dentro de uma pasta.
- Excluir pasta ou assunto com perguntas exige confirmação.

### 4.3 Tipos de pergunta

| Tipo | Criação | Correção |
| --- | --- | --- |
| Certo ou errado | Enunciado + resposta correta | Automática |
| Múltipla escolha | Enunciado + 2 a 6 alternativas, uma ou mais corretas | Automática |
| Dissertativa (digitar) | Enunciado + gabarito em texto | Comparação visual + autoavaliação |

### 4.4 Correção da dissertativa (estilo Anki)

1. O usuário digita a resposta e confirma.
2. O app mostra o gabarito completo ao lado da resposta digitada.
3. O app destaca palavras acertadas, ausentes e excedentes.
4. **O usuário decide** o resultado: **Acertei**, **Parcialmente** ou **Errei**.

O destaque é apenas um apoio visual e nunca define o resultado.

A comparação ignora maiúsculas, pontuação e espaços extras. Diferenças de acento são sinalizadas à parte.

### 4.5 Agendamento da revisão

Após responder, o usuário escolhe quando rever a questão:

| Opção | Intervalo  |
| --- | --- |
| Curto prazo | 3 minutos |
| Longo prazo | no final da sequencia de perguntas (como uma fila) |
| Não revisar | Sai da fila de revisão |
- A escolha vale para todos os tipos de pergunta.
- Nas objetivas, o resultado é automático (acertou ou errou) e o usuário escolhe apenas o prazo.

### 4.6 Sessão de estudo **[proposta]**

- Estudar uma pasta inteira ou um assunto específico.
- Modos: **Revisão** (cards vencidos e novos) e **Livre** (todos os cards, sem alterar o agendamento).
- Ordem aleatória.
- Resumo ao final: acertos, parciais, erros e assuntos a revisar.

### 4.7 Sugestão de assunto para revisar

- Ao errar, o app indica o assunto daquela pergunta como ponto de revisão, com atalho para estudá-lo.
- No resumo, os assuntos são ordenados por taxa de erro.
- **[proposta]** `taxa = (erros + 0,5 × parciais) / respostas`, considerando as respostas da sessão.

### 4.8 Compartilhamento

- O dono convida outro usuário por link. **[proposta]**
- O convidado estuda as mesmas perguntas, com o mesmo gabarito.
- O dono decide, para cada convidado, se ele pode criar perguntas.
- Progresso, respostas e agendamento são **individuais**.
- Alterações nas perguntas aparecem para todos os membros.

| Ação **[proposta]** | Dono | Convidado com criação | Convidado sem criação |
| --- | --- | --- | --- |
| Estudar | Sim | Sim | Sim |
| Criar pergunta | Sim | Sim | Não |
| Editar ou excluir as próprias perguntas | Sim | Sim | Não |
| Editar ou excluir perguntas de outros | Sim | Não | Não |
| Gerenciar assuntos e pasta | Sim | Não | Não |
| Convidar, remover, mudar permissão | Sim | Não | Não |

### 4.9 PWA

- Instalável no celular e no desktop.
- Estudo offline das pastas já abertas, com sincronização das respostas ao reconectar.
- Deve ter o desenvolvimento e deploy completamente gratuito.

## 5. Fora do MVP

- Avaliação de respostas dissertativas por IA (ideia futura: API do Gemini, se houver opção gratuita viável).
- Importação de baralhos do Anki, imagens e áudio nos cards, notificação push.

## 6. Telas

1. Login e cadastro
2. Início: pastas próprias, compartilhadas e total de revisões do dia
3. Pasta: assuntos, perguntas e botão "Estudar"
4. Criar ou editar pergunta
5. Sessão de estudo
6. Resumo da sessão
7. Compartilhamento da pasta
8. Aceitar convite
9. Configurações: conta e tema

## 7. Design

- Mobile first, responsivo para desktop.
- Temas claro e escuro.
- Visual limpo, com uma cor de destaque por pasta.
- Card central grande, botões de avaliação acessíveis com o polegar.
- Animação suave ao revelar o gabarito, respeitando `prefers-reduced-motion`.
- Resultado indicado por cor **e** ícone ou texto.

o design será feito no figma e passado para o claude em breve, primeiro vamos focar nas funcionalidades.

## 8. Modelo de dados **[proposta]**

| Tabela | Campos principais |
| --- | --- |
| `profiles` | id, name |
| `folders` | id, owner_id, name, color |
| `subjects` | id, folder_id, name |
| `cards` | id, subject_id, author_id, type, prompt, answer (jsonb), explanation |
| `folder_members` | folder_id, user_id, can_create |
| `invites` | id, folder_id, token, can_create, expires_at, revoked_at |
| `reviews` | id, user_id, card_id, result, typed_answer, answered_at |
| `card_progress` | user_id, card_id, due_at, suspended |
- `type`: `true_false`, `multiple_choice`, `written`
- `result`: `correct`, `partial`, `wrong`

## 9. Segurança

- Permissões garantidas no banco (Row Level Security), não só na interface.
- Somente membros acessam o conteúdo de uma pasta.
- Cada usuário acessa apenas o próprio progresso.

## 10. Critérios de aceite

- [ ]  Usuário cria pasta, assunto e perguntas dos três tipos.
- [ ]  Objetivas são corrigidas automaticamente.
- [ ]  Dissertativa mostra gabarito e comparação de palavras, e o usuário escolhe entre três resultados.
- [ ]  Usuário escolhe curto prazo, longo prazo ou não revisar, e a fila respeita a escolha.
- [ ]  Ao errar, o app indica o assunto a revisar.
- [ ]  Convidado estuda a pasta com o mesmo gabarito.
- [ ]  Convidado sem permissão não consegue criar perguntas, nem chamando a API diretamente.
- [ ]  O progresso de um usuário não altera o de outro.
- [ ]  O app é instalável como PWA.
- [ ]  Uma sessão de pasta já aberta funciona offline e sincroniza depois.

## 11. Fases de desenvolvimento **[proposta]**

1. **Base:** projeto, shadcn/ui, tema, rotas, autenticação.
2. **Conteúdo:** pastas, assuntos e perguntas.
3. **Estudo:** sessão, correção, autoavaliação.
4. **Revisão:** agendamento, resumo e sugestão de assuntos.
5. **Compartilhamento:** convites, permissões e regras de segurança.
6. **PWA:** instalação, offline, sincronização e acabamento visual.