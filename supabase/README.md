# Supabase — conta e sincronização

Este guia cria o projeto Supabase usado pelo Beman. O app funciona sem ele; a
nuvem é opcional e só entra em ação quando as variáveis abaixo existem no build.

## 1. Criar o projeto

1. Acesse <https://supabase.com> e crie uma conta gratuita.
2. **New project**: escolha um nome (ex.: `beman`), uma senha forte para o banco
   e a região mais próxima (ex.: `South America (São Paulo)`).
3. Espere a criação terminar (leva alguns minutos).

## 2. Copiar as chaves

No painel do projeto, abra **Project Settings → API** e copie:

- **Project URL** → `VITE_SUPABASE_URL`
- **anon public** (em Project API keys) → `VITE_SUPABASE_ANON_KEY`

Crie `.env.local` na raiz do repositório (já está no `.gitignore`):

```bash
cp .env.example .env.local
```

E preencha:

```dotenv
VITE_SUPABASE_URL=https://SEU-PROJETO.supabase.co
VITE_SUPABASE_ANON_KEY=SUA_CHAVE_ANON_PUBLICA
VITE_SUPABASE_GOOGLE=false
```

> A chave `anon` é pública por design. A proteção real vem das políticas de RLS
> (Row Level Security) criadas no passo 3. Nunca use a chave `service_role` no
> frontend.

## 3. Criar a tabela e as políticas

1. No painel, abra **SQL Editor → New query**.
2. Rode os arquivos de `migrations/` em ordem:
   - [`20261212000000_app_state.sql`](./migrations/20261212000000_app_state.sql);
   - [`20261225000000_app_state_progress_guard.sql`](./migrations/20261225000000_app_state_progress_guard.sql);
   - [`20261225000100_app_state_revision_merge.sql`](./migrations/20261225000100_app_state_revision_merge.sql).

Isso cria:

- `public.app_state` — uma linha por usuário, com todo o estado do app em `jsonb`;
- RLS ligada, com políticas que só deixam cada pessoa ler/gravar a própria linha;
- um trigger que atualiza `updated_at` a cada escrita;
- a coluna `revision` e a RPC `beman_save_app_state`, que grava por
  compare-and-swap e devolve o estado atual quando outro aparelho gravou antes;
- escrita direta na tabela bloqueada para clientes autenticados: só a RPC grava.

Conferir depois: **Table Editor → app_state** deve existir, e **Authentication →
Policies** deve mostrar as quatro políticas `app_state_*_own`.

## 4. Configurar as URLs de login

Em **Authentication → URL Configuration**:

- **Site URL**: `https://beman.pages.dev`
- **Redirect URLs** (adicione as duas):
  - `https://beman.pages.dev/**`
  - `http://localhost:5173/**`

Sem isso, o link de confirmação de e-mail e o login com Google redirecionam para
o lugar errado.

## 5. Login por e-mail

Em **Authentication → Providers → Email**, o provider já vem habilitado.

Você escolhe como quer usar:

- **Confirm email ligado** (padrão): ao criar a conta, o Supabase envia um link
  de confirmação. O remetente padrão tem limite baixo de e-mails por hora; para
  uso pessoal, desligar a confirmação costuma ser mais prático.
- **Confirm email desligado**: o cadastro já entra direto. Vá em
  **Authentication → Providers → Email** e desative **Confirm email**.

Para redefinir senha no futuro, configure um SMTP próprio em
**Project Settings → Auth → SMTP**.

## 6. Login com Google (opcional)

Só faça isso se quiser o botão **Continuar com Google**.

1. No [Google Cloud Console](https://console.cloud.google.com/), crie um projeto.
2. **APIs & Services → OAuth consent screen**: tipo *External*, preencha nome e
   e-mail de suporte, e adicione seu e-mail em *Test users*.
3. **APIs & Services → Credentials → Create credentials → OAuth client ID**:
   - Tipo: **Web application**
   - **Authorized redirect URIs**:
     `https://SEU-PROJETO.supabase.co/auth/v1/callback`
4. Copie o **Client ID** e o **Client secret**.
5. No Supabase: **Authentication → Providers → Google** → habilite e cole os dois
   valores → **Save**.
6. No `.env.local`, mude para `VITE_SUPABASE_GOOGLE=true` e refaça o build.

## 7. Rodar e publicar

```bash
npm run dev     # http://localhost:5173
npm run build
npm run deploy  # Cloudflare Pages
```

O build lê `.env.local` automaticamente. **As variáveis entram no bundle em tempo
de build** — mudá-las exige um novo build/deploy.

Se um dia usar o deploy contínuo do Cloudflare Pages (build no servidor), cadastre
`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` e `VITE_SUPABASE_GOOGLE` em
**Settings → Environment variables** do projeto no Cloudflare.

## Como a sincronização funciona

- Todo estado do app (`perfil`, `settings`, `routineItems`, `dailyTasks`,
  `sessions`) vira uma linha em `app_state`, por usuário.
- Cada alteração local carimba `updatedAt` e agenda um envio com debounce de
  ~1,2s.
- Cada entidade (item de rotina, tarefa, sessão) tem seu próprio `updatedAt`;
  configurações e perfil têm carimbo por campo.
- Ao entrar, abrir ou após uma alteração local, o cliente busca o remoto e
  **mescla** os dois estados:
  - entidades são unidas por id; na mesma entidade vence o `updatedAt` mais novo;
  - deleções viram tombstones e se propagam para os outros aparelhos;
  - configurações e perfil mesclam por campo, preservando edições diferentes.
- O envio usa a RPC `beman_save_app_state` com a `revision` esperada. Se outro
  aparelho gravou antes, a RPC devolve `accepted: false` com o estado atual; o
  cliente mescla de novo e repete. Assim nenhum aparelho sobrescreve o documento
  inteiro com uma cópia atrasada.
- Se um aparelho antigo tentar escrita direta na tabela, a permissão foi revogada;
  ele precisa atualizar o app para sincronizar.
- A cada 5 minutos, com a aba visível, ele tenta buscar mudanças de outro
  dispositivo. Também tenta de novo quando a conexão volta.
- O `localStorage` continua sendo a fonte offline. Sem internet, tudo funciona e
  o envio fica pendente até a próxima alteração/conexão.

Limitação conhecida: o merge evita perder o documento inteiro, mas edições
simultâneas na **mesma** entidade continuam resolvidas por `updatedAt` (a mais
nova vence). Para uso pessoal em vários aparelhos, cada aparelho pode ficar
offline e sincronizar depois sem apagar o progresso dos outros.

## Problemas comuns

| Sintoma | Causa provável |
|---|---|
| «E-mail ou senha incorretos» | Senha errada ou conta ainda não criada |
| «Confirme seu e-mail antes de entrar» | Confirmação ligada e e-mail não confirmado |
| Erro `new row violates row-level security policy` | SQL do passo 3 não rodou ou usuário não autenticado |
| `relation "public.app_state" does not exist` | Tabela não criada (passo 3) |
| Login com Google volta para a página inicial sem sessão | Redirect URL não cadastrada (passo 4/6) |
| Sincroniza e não aparece em outro aparelho | Variáveis ausentes no build do outro deploy |
