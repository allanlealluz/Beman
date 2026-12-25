# Beman — foco, rotina e reflexão

[![CI](https://github.com/allanlealluz/Beman/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/allanlealluz/Beman/actions/workflows/ci.yml)
[![Demo](https://img.shields.io/badge/demo-beman.pages.dev-2ea44f)](https://beman.pages.dev)
[![Licença: MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-blue.svg)](LICENSE)

App **local-first** de produtividade que reúne rotina diária, Pomodoro e
citações em um só lugar. Funciona offline e sem cadastro; conta e sincronização
entre dispositivos são **opcionais e aditivas**. As citações vêm sempre de APIs
públicas — não existe uma coleção de frases embutida no código.

<p align="center">
  <img src="docs/screenshots/hoje.png" alt="Tela Hoje do Beman, com rotina, citação e progresso da meta" width="880">
</p>

## O que este projeto demonstra

- **Estado local soberano**: o app abre, lê e grava sem rede. A nuvem nunca é
  pré-requisito para usar o produto.
- **Sincronização com resolução de conflito**: `last-write-wins` explícito, com
  carimbo de tempo e envio com debounce.
- **Backend real com RLS**: Supabase Auth + Postgres; cada usuário só enxerga a
  própria linha. O isolamento foi testado com duas contas.
- **Timer correto por construção**: baseado em timestamp, não em contador — o
  tempo continua certo ao trocar de aba, suspender o celular ou recarregar.
- **Integrações resilientes**: quatro APIs de citação com cache, timeout,
  fallback e tradução automática.
- **Ciclo completo de entrega**: testes unitários, E2E, CI, deploy no Cloudflare
  Pages, HTTPS, CSP e HSTS.

## Funcionalidades

- **Hoje**: saudação, data, citação do dia, progresso da meta, streak, rotina do
  dia e lembrete gentil da próxima tarefa.
- **Foco**: Pomodoro com foco, pausa curta e pausa longa; pausar, retomar,
  encerrar ou concluir; tarefa vinculada; resumo ao concluir com horários e
  atalhos para pausa de 5 ou 15 min; sessões do dia.
- **Rotina**: criar, editar, pausar e remover itens recorrentes por dia da
  semana, com horário e pomodoros estimados.
- **Citações**: categorias (aleatória, Bíblia, estoicos, Nietzsche) e busca por
  tema, tudo buscado em APIs.
- **Histórico**: tempo focado, sessões, tarefas concluídas, streak e gráfico dos
  últimos 14 dias.
- **Ajustes**: durações do timer, meta diária, som, início automático,
  notificações, conta e sincronização, exportar/importar JSON e limpar dados.
- **Conta (opcional)**: cadastro por e-mail (e Google, se configurado) e
  sincronização de rotina, tarefas, sessões e ajustes.
- Layout responsivo: navegação lateral no desktop e barra inferior no mobile.

## Capturas

| Foco | Rotina |
| :---: | :---: |
| ![Tela Foco](docs/screenshots/foco.png) | ![Tela Rotina](docs/screenshots/rotina.png) |
| **Histórico** | **Citações** |
| ![Tela Histórico](docs/screenshots/historico.png) | ![Tela Citações](docs/screenshots/citacoes.png) |

<p align="center">
  <img src="docs/screenshots/mobile-hoje.png" alt="Tela Hoje no mobile" width="280">
  <br>
  <sub>Layout mobile — capturas geradas por <code>npm run screenshots</code>.</sub>
</p>

## Stack

| Camada | Escolha |
|---|---|
| UI | React 19 + TypeScript `strict` |
| Build | Vite 8 |
| Rotas | React Router 7 (`BrowserRouter` + fallback SPA) |
| Estado | Zustand com `persist` em `localStorage` |
| Nuvem (opcional) | Supabase Auth + Postgres com RLS |
| Testes | Vitest (domínio e stores) + Playwright (E2E) |
| Deploy | Cloudflare Pages (Wrangler) |

## Arquitetura

```mermaid
flowchart LR
  subgraph Browser["Navegador — local-first"]
    UI["React + TypeScript"] --> Store["Stores Zustand"]
    Store --> LS[("localStorage<br/>beman.app.v1")]
    Timer["Timer por timestamp"] --> Store
    Store --> Cache[("Cache de citações<br/>com TTL")]
  end

  Store -. "conta opcional" .-> Sync["Sync com merge por entidade<br/>CAS por revisão"]
  Sync --> Auth["Supabase Auth"]
  Sync --> DB[("Postgres<br/>public.app_state + RLS")]
  Cache --> APIs["Bible API · Wikiquote<br/>DummyJSON · MyMemory"]
```

O `localStorage` é a cópia de trabalho. Com uma conta, o estado também é gravado
em **uma linha JSONB por usuário** em `public.app_state`. Cada entidade carrega
seu próprio `updatedAt` e deleções viram tombstones; ao abrir, alterar ou entrar,
o app mescla o local com o remoto (união por id, configurações por campo) e
grava por compare-and-swap de revisão. Se outro aparelho gravou antes, o cliente
mescla de novo e tenta outra vez. Sem internet, tudo continua local e o envio
fica pendente.

### Timer

O timer **não decrementa um contador**. A sessão guarda `startedAt`,
`pausedSeconds`/`pausedAt`, `plannedSeconds` e `status`. O tempo restante é
derivado a cada segundo:

```ts
const decorrido = Date.now() - startedAt - pausadoMs;
const restante = Math.max(0, plannedSeconds * 1000 - decorrido);
```

O `setInterval` apenas redesenha a tela. Sessões que expiram enquanto o app está
fechado são concluídas na próxima abertura e registradas no histórico.

### Citações 100% via API

| Fonte | Uso |
|---|---|
| [Bible API](https://bible-api.com) (BPM) | Versículos em português, domínio público |
| [Wikiquote pt](https://pt.wikiquote.org) | Marco Aurélio, Sêneca, Epicteto e Nietzsche |
| [DummyJSON Quotes](https://dummyjson.com/docs/quotes) | Citações em inglês |
| [MyMemory](https://mymemory.translated.net) | Tradução automática para português |

O parser do Wikiquote entende `{{Citação temática}}`, remove referências, links e
templates aninhados e ignora seções “Sobre o autor”. As requisições passam por
uma fila com atraso para evitar `429`, e citações/traduções ficam em cache com
TTL. Se uma fonte falha, o serviço tenta a próxima; a última citação carregada
continua visível.

## Como rodar

Requisitos: **Node 22+**.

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

### Scripts

| Script | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Typecheck + build em `dist/` |
| `npm run preview` | Prévia do build |
| `npm test` | Testes unitários com Vitest |
| `npm run test:watch` | Testes em modo watch |
| `npm run test:e2e` | Testes E2E com Playwright |
| `npm run screenshots` | Gera as capturas de `docs/screenshots/` |
| `npm run typecheck` | Checagem de tipos |
| `npm run deploy` | Build + publicação no Cloudflare Pages |
| `npm run preview:cf` | Prévia local no runtime do Cloudflare |

Para rodar o E2E pela primeira vez, instale o navegador do Playwright:

```bash
npx playwright install chromium
```

O script de capturas sobe um Vite próprio e semeia dados de exemplo, então não
depende de um servidor aberto em outro terminal.

> No Windows, se `npm` for bloqueado por política de execução, use `npm.cmd`.

## Decisões de engenharia (e o que custaram)

| Decisão | Por quê | Tradeoff |
|---|---|---|
| Estado local soberano; nuvem aditiva | Abre e funciona sem rede ou login | O sync precisa resolver conflito |
| Uma linha JSONB por usuário | Schema evolui sem migrações; RLS simples | Merge precisa carregar o documento inteiro, mas preserva entidades dos dois lados |
| Merge por entidade + tombstones + CAS por revisão | Vários aparelhos podem ficar offline e sincronizar sem perder progresso | Metadados extras (`updatedAt` por entidade e lápides) e mais lógica de merge |
| Timer por timestamp | Correto após suspender, trocar de aba ou recarregar | Recalcula a cada render; sessão expirada só é fechada no próximo tick |
| Citações só por API + cache/fallback | Conteúdo real e variado, sem frases fixas | Depende de terceiros; parser pode quebrar se o formato mudar |
| `BrowserRouter` + `_redirects` | URLs limpas e compartilháveis | A hospedagem precisa de fallback para `index.html` |
| CSP com allow-list | Reduz superfície de XSS e clickjacking | Adicionar uma API de citação exige atualizar a política |
| Senha mínima de 8 caracteres | Barreira mínima sem impor regras de composição | Ainda não há MFA nem “esqueci a senha” na interface |

A sincronização continua sendo um documento JSONB por usuário, mas o merge é
feito por entidade e por campo de configuração, com tombstones para deleções e
revisão no Postgres para resolver corridas entre aparelhos. Edições simultâneas
na mesma entidade ainda são resolvidas por `updatedAt` (o mais novo vence); o
que se perdeu foi a sobrescrita do documento inteiro.

## Qualidade e testes

```bash
npm test          # 62 testes unitários
npm run test:e2e  # 2 fluxos ponta a ponta
npm run build     # typecheck + bundle
```

Os testes unitários cobrem cálculo de timer (pausa, retomada e expiração),
geração e ordenação de tarefas, estatísticas/streak, parser do Wikiquote,
resolução de conflito da sincronização, import/export e ações principais das
stores.

Os testes E2E cobrem o fluxo crítico — criar um item de rotina, concluir a
tarefa gerada, iniciar/pausar/retomar/concluir uma sessão de foco e chegar ao
histórico — além de deep links sem `#` (`/settings`, `/history`).

O workflow [`.github/workflows/ci.yml`](.github/workflows/ci.yml) roda em todo
push e pull request:

- `quality`: `npm ci`, typecheck, testes e build;
- `e2e`: instala o Chromium e roda o Playwright, guardando o relatório em caso
  de falha.

## Segurança

- **RLS por usuário** em `public.app_state`: leitura, inserção, atualização e
  exclusão só alcançam a própria linha.
- **Isolamento verificado com duas contas**: update/delete cruzados afetaram 0
  linhas, insert cruzado retornou 403 e requisição anônima retornou 401.
- **CSP e HSTS** em [`public/_headers`](public/_headers), com allow-list para
  Supabase e as APIs de citação. `style-src` permite `'unsafe-inline'` por causa
  dos estilos inline do React e das fontes; scripts continuam restritos a
  `'self'`.
- **Segredos fora do git**: `.env.local` é ignorado; só a URL e a chave anônima
  (públicas por natureza) chegam ao bundle.
- **Senha mínima de 8 caracteres**, validada na UI e no Supabase Auth.
- `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`,
  `Permissions-Policy` e `Cross-Origin-Opener-Policy` também são enviados.

Limitações conscientes: não há MFA, recuperação de senha na interface nem
exclusão de conta pelo app. Para uso pessoal, o cadastro por e-mail usa
confirmação automática; um produto público deveria exigir verificação de e-mail
e SMTP próprio.

## Deploy

Produção: **<https://beman.pages.dev>**

O build é estático. O [`public/_redirects`](public/_redirects) garante que rotas
como `/settings` e `/history` funcionem ao serem abertas diretamente:

```text
/*  /index.html  200
```

Publicar uma nova versão:

```bash
npx wrangler login   # só na primeira vez
npm run deploy
```

O script roda o build e envia `dist/` para o projeto `beman` no Cloudflare Pages
(branch de produção `main`). `wrangler.toml` define o projeto e a pasta de saída;
`public/_headers` define cache e cabeçalhos de segurança.

As variáveis `VITE_*` são embutidas no build. Para deploy local, mantenha
`.env.local` na raiz. Para deploy contínuo no Cloudflare, cadastre
`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` e, se usar,
`VITE_SUPABASE_GOOGLE` nas variáveis de ambiente do projeto — trocar qualquer
uma exige um novo build.

## Limitações e próximos passos

- Sync é *last-write-wins*: edições simultâneas podem se sobrescrever.
- Sem “esqueci a senha” na UI; redefina pelo painel do Supabase ou configure SMTP.
- Notificações do navegador só funcionam com o app aberto.
- Limpar os dados apaga a cópia local e, se logado, também a sincronizada;
  exporte um backup antes.
- Citações dependem de APIs públicas e podem falhar ou mudar de formato.
- Roadmap: PWA instalável, Web Push, recuperação/exclusão de conta, merge de
  conflitos por entidade e gráficos de consistência.

## Estrutura

```text
src/
  app/          # bootstrap, SessionWatcher (título, som, wake lock, expiração)
  components/   # shell, citação, progresso, tarefas, conta, toasts…
  domain/       # tipos, datas, timer, tarefas, estatísticas, parser, sync
  hooks/        # useNow e afins
  lib/          # ids, formatação, som
  pages/        # Hoje, Foco, Rotina, Citações, Histórico, Ajustes
  services/     # HTTP, cache, APIs de citação, Supabase e sync
  store/        # Zustand (dados, citação e nuvem)
  styles/       # global.css
supabase/       # migration SQL + guia de configuração
e2e/            # testes Playwright
scripts/        # geração de capturas
legacy/         # site estático antigo preservado
```

## English summary

Beman is a **local-first productivity app** built with React, TypeScript and
Vite. It combines a daily routine, a Pomodoro timer and quotes fetched from
public APIs. It works fully offline without an account; optional Supabase
authentication adds cross-device sync backed by Postgres with row-level
security.

Highlights: timestamp-based timer that survives reloads and tab changes,
last-write-wins sync, cached API integrations with fallbacks, 62 unit tests,
2 Playwright E2E flows, GitHub Actions CI, and a Cloudflare Pages deployment
with CSP/HSTS. The codebase and UI copy are in Brazilian Portuguese.

## Licença

[MIT](LICENSE) © AlephGoldstein
