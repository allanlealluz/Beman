# Beman — foco, rotina e reflexão

Um único app para citações, rotina diária e sessões de foco. As citações vêm
sempre de APIs públicas — não há frases prontas no código.

O app funciona 100% local (offline, sem cadastro) e, opcionalmente, sincroniza os
dados entre dispositivos com uma conta no Supabase.

## O que já funciona

- **Hoje**: saudação, data, citação do dia, progresso da meta, streak, rotina do
  dia e um lembrete gentil da próxima tarefa.
- **Foco**: Pomodoro com foco, pausa curta e pausa longa; timer baseado em
  horário real; pausar/retomar/encerrar; tarefa vinculada; sessões do dia.
- **Rotina**: criar, editar, pausar e remover itens recorrentes por dia da
  semana, com horário e pomodoros estimados.
- **Citações**: categorias (aleatória, Bíblia, estoicos, Nietzsche) e busca por
  tema, tudo buscado em APIs.
- **Histórico**: tempo focado, sessões, tarefas concluídas, streak e gráfico dos
  últimos 14 dias.
- **Ajustes**: durações do timer, meta diária, som, início automático,
  notificações do navegador, conta e sincronização, exportar/importar JSON e
  limpar dados.
- **Conta (opcional)**: criar conta com e-mail (e Google, se configurado) e
  sincronizar rotina, tarefas, sessões e ajustes entre dispositivos.
- Layout responsivo com navegação lateral no desktop e barra inferior no mobile.

## Stack

- Vite + React + TypeScript
- React Router (`HashRouter`, compatível com GitHub Pages)
- Zustand com `persist` em `localStorage`
- Supabase (Auth + Postgres com RLS) para conta e sincronização opcional
- Lucide React para ícones
- Vitest para testes de domínio e store
- Cloudflare Pages para hospedagem estática

## Como rodar

Requisitos: Node 20+.

```bash
npm install
npm run dev
```

Cadastro e sincronização são opcionais. Para ativá-los, crie um projeto no
Supabase (passo a passo em [`supabase/README.md`](supabase/README.md)) e copie as
chaves:

```bash
cp .env.example .env.local
```

Sem `.env.local`, o app abre normalmente e mostra a nuvem como desativada.

Build de produção:

```bash
npm run build
npm run preview
```

### Scripts

| Script | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Typecheck + build em `dist/` |
| `npm run preview` | Prévia do build |
| `npm run test` | Testes com Vitest |
| `npm run test:watch` | Testes em modo watch |
| `npm run typecheck` | Checagem de tipos |
| `npm run deploy` | Build + publicação no Cloudflare Pages |
| `npm run preview:cf` | Prévia local do build no runtime do Cloudflare |

> No Windows, se `npm` for bloqueado por política de execução, use `npm.cmd`.

## Como o timer funciona

O timer **não decrementa um contador**. A sessão guarda:

- `startedAt`
- `pausedSeconds` / `pausedAt`
- `plannedSeconds`
- `status`

O tempo restante é calculado a cada segundo:

```ts
const decorrido = Date.now() - startedAt - pausadoMs;
const restante = Math.max(0, plannedSeconds * 1000 - decorrido);
```

O `setInterval` apenas redesenha a tela. Isso mantém o tempo correto ao trocar de
aba, bloquear o celular ou recarregar a página. Sessões expiradas são concluídas
automaticamente e registradas no histórico.

## Citações 100% via API

Não existe array de frases no código. As fontes são:

| Fonte | Uso |
|---|---|
| [Bible API](https://bible-api.com) (BPM) | Versículos em português, domínio público |
| [Wikiquote pt](https://pt.wikiquote.org) | Marco Aurélio, Sêneca, Epicteto e Nietzsche |
| [DummyJSON Quotes](https://dummyjson.com/docs/quotes) | Citações em inglês |
| [MyMemory](https://mymemory.translated.net) | Tradução automática para português |

Detalhes de implementação:

- A Bíblia usa o identificador `bpm` (o antigo `almeida` não existe mais).
- O parser do Wikiquote entende `{{Citação temática}}`, remove referências,
  links e templates aninhados e ignora seções “Sobre o autor”.
- Requisições ao Wikiquote passam por uma fila com atraso para evitar `429`.
- Citações e traduções ficam em cache com TTL (7 dias para Wikiquote, 30 dias
  para traduções).
- Se uma fonte falhar, o serviço tenta a próxima. A última citação carregada
  continua visível quando a atualização falha.
- As APIs mortas `stoic-quotes.com` e `quote-garden.onrender.com` foram removidas.

## Dados e sincronização

Por padrão, tudo fica no `localStorage` deste navegador:

- `beman.app.v1` — perfil, ajustes, rotina, tarefas diárias e sessões
- `beman.quote.v1` — última citação carregada
- `beman.cache.*` — cache das APIs com expiração

Com uma conta (opcional), o mesmo estado também fica em uma linha da tabela
`public.app_state` no Supabase, protegida por RLS: cada usuário só lê e grava a
própria linha.

- Cada alteração local carimba `updatedAt` e agenda um envio com debounce.
- Ao entrar/abrir, o app compara o carimbo local com o remoto (*last-write-wins*)
  e baixa ou envia o que for mais novo.
- Sem internet, tudo continua funcionando localmente; o envio fica pendente.
- O `localStorage` continua sendo a cópia offline.

Detalhes de instalação, URLs de login, Google OAuth e solução de problemas estão
em [`supabase/README.md`](supabase/README.md).

O projeto Supabase deste app já está criado e configurado. As credenciais
públicas ficam em `.env.local` (fora do git — use `.env.example` como modelo) e
o cadastro por e-mail está sem confirmação obrigatória, para simplificar o uso
pessoal. O login com Google ainda não está habilitado.

Use **Ajustes → Seus dados** para exportar um JSON, importar em outro navegador
ou limpar tudo. A importação valida o formato, carimba como alteração local e
substitui os dados atuais (quando logado, o backup importado é enviado à nuvem).

### Modelo principal

```ts
type RoutineItem = {
  id: string;
  title: string;
  weekdays: number[];       // 0 = domingo ... 6 = sábado
  scheduledTime?: string;   // "09:00"
  estimatedPomodoros: number;
  active: boolean;
};

type DailyTask = {
  id: string;
  routineItemId?: string;
  date: string;             // "2026-12-12", no fuso local
  title: string;
  status: 'pending' | 'done' | 'skipped';
  pomodorosDone: number;
  estimatedPomodoros: number;
};

type FocusSession = {
  id: string;
  taskId?: string;
  mode: 'focus' | 'short_break' | 'long_break';
  plannedSeconds: number;
  startedAt: string;
  endedAt?: string;
  pausedSeconds: number;
  status: 'running' | 'paused' | 'completed' | 'abandoned';
};

type AppData = {
  schemaVersion: number;
  updatedAt: string;        // ISO da última alteração, usado no sync
  profile: { name: string };
  settings: Settings;
  routineItems: RoutineItem[];
  dailyTasks: DailyTask[];
  sessions: FocusSession[];
};
```

As tarefas do dia são geradas de forma preguiçosa: quando o app abre, ele cria
as tarefas daquele dia a partir dos itens ativos da rotina. Não há cron nem
servidor.

## Estrutura

```text
src/
  app/
    SessionWatcher.tsx     # conclusão automática, título da aba, som, wake lock
  components/              # shell, citação, progresso, tarefas, conta, toasts…
  domain/                  # tipos, datas, timer, tarefas, estatísticas, parser, sync
  hooks/
  lib/                     # ids, formatação, som
  pages/                   # Hoje, Foco, Rotina, Citações, Histórico, Ajustes
  services/                # HTTP, cache, APIs de citação, Supabase e sync
  store/                   # Zustand (dados do app, citação e nuvem)
  styles/global.css
supabase/                  # migration SQL + guia de configuração
legacy/                    # site estático antigo preservado
```

## Testes

```bash
npm run test
```

Cobrem o cálculo do timer (incluindo pausa e expiração), geração e ordenação de
tarefas, estatísticas/streak, parser do Wikiquote, resolução de conflito da
sincronização e ações principais do store (sessões, tarefas, import/export,
carimbos de tempo).

## Deploy

O app é publicado no **Cloudflare Pages**: <https://beman.pages.dev>.

O build usa `base: './'` e `HashRouter`, então é um site estático puro. Como as
rotas usam `#`, não é necessário fallback de SPA nem redirects.

### Publicar uma nova versão

```bash
npx wrangler login   # só na primeira vez
npm run deploy
```

O script `deploy` roda o typecheck, o build em `dist/` e envia o resultado para o
projeto `beman` do Cloudflare (branch de produção `main`). O endereço de produção
é estável: <https://beman.pages.dev>.

Configuração usada:

- `wrangler.toml` — nome do projeto, `pages_build_output_dir = "dist"` e data de
  compatibilidade.
- `public/_headers` — cabeçalhos de segurança e cache imutável para `/assets/*`.
  Não há CSP para não bloquear as APIs de citação nem as fontes do Google Fonts.

Sem login, o Wrangler salva o token OAuth localmente. Em CI, use
`CLOUDFLARE_API_TOKEN` e `CLOUDFLARE_ACCOUNT_ID`.

### Variáveis do Supabase no deploy

As variáveis `VITE_*` são embutidas no bundle durante o build. Para publicar com
conta e sincronização:

- **Deploy com `npm run deploy`**: mantenha `.env.local` na raiz; o build local lê
  esse arquivo.
- **Deploy contínuo do Cloudflare**: cadastre `VITE_SUPABASE_URL`,
  `VITE_SUPABASE_ANON_KEY` e, se usar, `VITE_SUPABASE_GOOGLE` em **Settings →
  Environment variables** do projeto no Cloudflare.

Trocar uma variável exige um novo build.

### Deploy contínuo (opcional)

Para publicar automaticamente a cada push, conecte o repositório
`allanlealluz/Beman` no painel do Cloudflare Pages:

- Build command: `npm run build`
- Build output directory: `dist`
- Production branch: `main`

Assim o Cloudflare faz o build a cada push, sem precisar rodar `npm run deploy`.

### Outros provedores

O mesmo `dist/` funciona em qualquer hospedagem estática (GitHub Pages, Netlify,
Vercel). Basta publicar o conteúdo de `dist/`.

## Limitações atuais

- A sincronização é opcional e *last-write-wins*: edições simultâneas em dois
  aparelhos podem sobrescrever uma à outra.
- Ainda não há "esqueci a senha" na tela; redefina pelo painel do Supabase ou
  configure o SMTP próprio.
- Notificações do navegador só funcionam com o app aberto.
- Limpar os dados apaga a cópia local e, se estiver logado, também a sincronizada;
  exporte um backup antes.
- As citações dependem de APIs públicas e podem falhar ou mudar de formato.

## Próximas fases

1. **Lembretes**: PWA instalável, Web Push, e-mail diário e lembretes nos
   horários da rotina.
2. **Conta**: recuperação de senha na interface, exclusão de conta e revisão de
   conflitos de sincronização.
3. **Produto**: calendário de consistência, gráficos, diário estoico, temas e
   eventual app nativo com Capacitor.

## Site antigo

A versão estática anterior foi preservada em `legacy/` (`index.html`, `CSS/`,
`JS/` e `stoic.ico`). Ela não faz parte do build novo e pode ser removida quando
não for mais útil como referência.
