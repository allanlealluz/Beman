# Plano de estudos — CLC Store (10 semanas)

> **Nota sobre este repositório:** o plano foi escrito para a **CLC Store**
> (Next.js + Tailwind + Firestore + Stripe + NextAuth). O workspace onde ele foi
> salvo é o **Beman** (React + Vite + Supabase + Cloudflare Pages), então os
> caminhos de arquivo citados abaixo (`app/globals.css`, `proxy.ts`,
> `lib/validar-itens.ts`, …) existem no repositório da loja, não aqui. Guarde este
> documento no repo da CLC Store quando começar a estudar.

Ritmo sugerido: **10 semanas**, ~1h30 por dia (ou 2h em 5 dias). Cada semana tem:
conceitos, documentação, arquivos para ler, exercícios e uma sugestão de como
aplicar.

## Legenda dos links

- 📘 **Oficial** — documentação do próprio projeto/biblioteca. É a fonte da verdade.
- 🗺️ **Roadmap** — visão geral do assunto para se localizar.
- 🎓 **W3Schools** — referência rápida e exercícios. Ótimo para começar, raso para aprofundar.
- 🧪 **Prática** — laboratório, academy ou desafio para treinar.

## Antes de começar (Semana 0)

Instale e confira:

- Node 22+ e npm
- Git e uma conta no GitHub
- VS Code (ou editor equivalente)
- Stripe CLI (`stripe login`) e Firebase CLI (`npm i -g firebase-tools`)
- Playwright (`npx playwright install chromium`)

Links de apoio:

- Git Book (pt-BR): <https://git-scm.com/book/pt-br/v2>
- W3Schools Git: <https://www.w3schools.com/git/>
- GitHub Docs (pt-BR): <https://docs.github.com/pt>
- roadmap.sh DevOps: <https://roadmap.sh/devops>
- 🧪 LabEx (labs práticos de Linux/DevOps): <https://labex.io/learn>
- 🧪 Coddy (prática interativa de código): <https://coddy.tech/>

## Rotina no Beman

A rotina foi equilibrada para ~**3h por dia** (Seg-Sex), em 4 blocos:

| Horário | Bloco | Pomodoros |
|---|---|---|
| 19:00 | CLC Store (teoria, exercício, quebrar, revisão) | 2 |
| 20:00 | Plano atual (as tarefas já agendadas) | 2-3 |
| 21:00 | Leitura | 1 |
| 21:30 | Fechamento · diário de estudo | 1 |

Total: **6-7 pomodoros** (~3h a 3h30 com pausas). A CLC alterna por dia:

| Dia | Foco da CLC |
|---|---|
| Seg | Teoria: conceitos + leitura dos arquivos |
| Ter | Exercícios I |
| Qua | Quebrar & consertar |
| Qui | Exercícios II + documentação |
| Sex | Revisão da semana |

No arquivo mesclado `beman-com-estudos.json`, a leitura foi reduzida de 4 para 1
pomodoro e as tarefas futuras do plano atual ganharam horário 20:00, para os
blocos ficarem na ordem.

Também deixei na rotina o item **IA · trilha de engenharia** (seg/qua/sex, 2
pomodoros), **inativo**: a rotina do Beman não tem data de início, então ele só
gera tarefas quando você ativar. O conteúdo da trilha está em
[`plano-ia.md`](plano-ia.md).

Nos fins de semana entraram duas revisões curtas (1 pomodoro cada), para o
conteúdo que não depende de linguagem:

- **Sábado · Estruturas de dados** — Big-O, VisuAlgo e 1 problema no NeetCode.
- **Domingo · System patterns** — Refactoring Guru, System Design Primer e o
  roadmap de system design.

### Como importar (caminho seguro, preserva seus dados)

1. No Beman: **Ajustes → Exportar dados**. Guarde o JSON.
2. Rode na raiz do repositório:

   ```bash
   node scripts/merge-rotina-estudos.mjs caminho/do/beman-dados.json docs/rotina-estudos-beman.json docs/beman-com-estudos.json
   ```

3. No Beman: **Ajustes → Importar dados →** `docs/beman-com-estudos.json`.

### Como importar (direto)

- **Ajustes → Importar dados →** `docs/rotina-estudos-beman.json`.

> ⚠️ Importar **substitui** rotina, tarefas, sessões, ajustes e perfil. Use o
> caminho direto só com backup em mãos e, se estiver logado, lembre que o sync
> pode enviar esse estado para a nuvem.

Depois de importar, edite qualquer item em **Rotina** para mudar horário, dias ou
pomodoros. Toda segunda, atualize o "Semana N" nas notas (ou consulte direto este
documento).

---

## Semana 1 — Tailwind CSS 4 e design system

**Conceitos:** utilitários, `@theme` (tokens), responsividade (`sm: md: lg:`),
estados (`hover`, `focus-visible`, `disabled`), acessibilidade básica.

**No projeto:** `app/globals.css`, `components/`, `app/layout.tsx`

### 📚 Documentação

- 📘 Tailwind CSS (início): <https://tailwindcss.com/docs>
- 📘 Tema e tokens (`@theme`): <https://tailwindcss.com/docs/theme>
- 📘 Responsividade: <https://tailwindcss.com/docs/responsive-design>
- 📘 Estados (`hover`, `focus-visible`, `disabled`…): <https://tailwindcss.com/docs/hover-focus-and-other-states>
- 📘 MDN CSS: <https://developer.mozilla.org/pt-BR/docs/Web/CSS>
- 🎓 W3Schools CSS: <https://www.w3schools.com/css/>
- 🗺️ Roadmap Frontend: <https://roadmap.sh/frontend>
- 🧪 Acessibilidade (MDN): <https://developer.mozilla.org/pt-BR/docs/Learn/Accessibility>
- 🧪 WCAG 2.2 (referência rápida): <https://www.w3.org/WAI/WCAG22/quickref/>
- 🧪 Lighthouse: <https://developer.chrome.com/docs/lighthouse/overview>
- 🧪 Coddy HTML/CSS (prática interativa): <https://coddy.tech/>

### Exercícios

1. Troque a paleta (rose → outra) só em `globals.css` + classes e veja o site mudar inteiro.
2. Crie um componente `Button` com variantes (`primary`, `secondary`, `danger`) usando props.
3. Passe a home no Lighthouse (aba de acessibilidade) e corrija o que ele apontar.
4. No Coddy, faça uma sessão curta de HTML/CSS (flexbox, grid ou responsividade) e replique o layout aprendido num componente simples do projeto.

### 🛠️ Como aplicar

- Antes de ler a doc inteira, inspecione a home no DevTools e anote 10 classes utilitárias com o efeito de cada uma.
- Troque **um** token de cor em `@theme` e observe o alcance da mudança. Se precisar editar 20 componentes, o design system está vazando.
- Implemente o `Button` com um tipo `variant` (união de strings) e use-o em 3 lugares. Se surgir `!important`, o componente está mal desenhado.
- Rode o Lighthouse em modo mobile e trate primeiro os erros de contraste e de nome acessível.
- Se sobrar tempo, use o Coddy para praticar um conceito isolado (CSS grid/flex, seletores ou Tailwind) antes de voltar ao projeto.

---

## Semana 2 — JavaScript moderno e React 19

**Conceitos:** componentes, props, estado, `useState`, `useEffect`, `useRef`,
`useContext`, renderização condicional e listas com `key`.

**No projeto:** `context/CartContext.tsx`, `context/AuthContext.tsx`,
`components/ProductCard.tsx`

### 📚 Documentação

- 📘 JavaScript.info (curso completo): <https://javascript.info/>
- 📘 MDN Guia de JavaScript: <https://developer.mozilla.org/pt-BR/docs/Web/JavaScript/Guide>
- 🎓 W3Schools JavaScript: <https://www.w3schools.com/js/>
- 📘 React — Learn: <https://react.dev/learn>
- 📘 Referência dos Hooks: <https://react.dev/reference/react>
- 📘 Quando **não** usar Effect: <https://react.dev/learn/you-might-not-need-an-effect>
- 📘 Context: <https://react.dev/learn/passing-data-deeply-with-context>
- 📘 `localStorage` (MDN): <https://developer.mozilla.org/pt-BR/docs/Web/API/Window/localStorage>
- 🗺️ Roadmap React: <https://roadmap.sh/react>
- 🎓 W3Schools React: <https://www.w3schools.com/react/>
- 🧪 Coddy (prática interativa de JS/React): <https://coddy.tech/>

### Exercícios

1. Explique por que `limparCarrinho` num `useEffect` sem cuidado pode entrar em loop infinito (olhe `components/LimparCarrinho.tsx`).
2. Adicione um Context de "favoritos" com persistência em `localStorage`.
3. Faça um componente de "toast" (mensagem que aparece e some) sem biblioteca.
4. No Coddy, faça um desafio curto de JavaScript (arrays, objetos ou funções) para aquecer antes de implementar o Context de favoritos.

### 🛠️ Como aplicar

- Abra `CartContext` e desenhe no papel: quem lê o estado, quem escreve, o que re-renderiza.
- Reproduza o loop de propósito: `useEffect(() => limparCarrinho(), [limparCarrinho])` e observe o console. Depois conserte com uma condição de guarda ou removendo o Effect (veja "You Might Not Need an Effect").
- Favoritos: `useContext` + `useState` inicializado de `localStorage` + gravação em `useEffect`. Teste recarregando a página.
- Toast: `setTimeout` + cleanup no retorno do Effect. Desmonte o componente antes do timeout e confirme que não há warning nem `setState` em componente desmontado.

---

## Semana 3 — TypeScript a fundo

**Conceitos:** `interface`, `type`, união discriminada, narrowing, genéricos,
`strict`, tipos de terceiros (`declare module`).

**No projeto:** `lib/types.ts`, `lib/pedidos.ts`, `lib/validar-itens.ts`,
`app/types/next-auth.d.ts`

### 📚 Documentação

- 📘 TypeScript Handbook: <https://www.typescriptlang.org/docs/handbook/intro.html>
- 📘 Narrowing (inclui união discriminada): <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- 📘 Genéricos: <https://www.typescriptlang.org/docs/handbook/2/generics.html>
- 📘 `strict` no tsconfig: <https://www.typescriptlang.org/tsconfig/strict.html>
- 📘 Declaration merging / module augmentation: <https://www.typescriptlang.org/docs/handbook/declaration-merging.html>
- 📘 Tipagem da sessão no Auth.js: <https://authjs.dev/getting-started/typescript>
- 🗺️ Roadmap TypeScript: <https://roadmap.sh/typescript>
- 🎓 W3Schools TypeScript: <https://www.w3schools.com/typescript/>
- 🧪 Desafios de tipos: <https://github.com/type-challenges/type-challenges>
- 🧪 Coddy TypeScript (prática interativa): <https://coddy.tech/landing/typescript>

### Exercícios

1. Entenda `ResultadoItens` em `lib/validar-itens.ts`: por que `ok: true/false` separa os casos?
2. Estenda `Session` do NextAuth com um campo novo e veja o editor acusar erro até você tipar.
3. Escreva uma função genérica `agrupar<T>(lista: T[], chave: (item: T) => string)`.
4. No Coddy (TypeScript), pratique tipos, uniões e generics em exercícios curtos e depois aplique o mesmo padrão no código da loja.

### 🛠️ Como aplicar

- Reescreva `ResultadoItens` como união discriminada e consuma com `switch`. Esqueça um caso de propósito: o TS deve acusar (use `never` no `default`).
- Em `next-auth.d.ts`, adicione `papel?: "admin" | "cliente"` na `Session`. Siga o erro do editor até o `jwt`/`session` callback.
- Em `agrupar<T>`, teste com `Produto[]` e `Pedido[]`. Se o retorno virar `any`, o genérico está no lugar errado.
- Ative `strict` (se ainda não estiver) e anote cada erro: cada um é uma pergunta sobre o domínio.

---

## Semana 4 — Next.js 16 (App Router)

**Conceitos:** Server vs Client Components, `layout.tsx`, `page.tsx`,
`params/searchParams` como Promise, renderização estática vs dinâmica
(`dynamic = 'force-dynamic'`), route handlers, server actions, metadata,
`proxy.ts` (antigo middleware).

**No projeto:** todo o `app/`,
`app/api/pagamento/stripe/checkout/route.ts`,
`app/admin/produtos/actions.ts`, `proxy.ts`

### 📚 Documentação

- 📘 Next.js Docs: <https://nextjs.org/docs>
- 📘 Curso oficial Next.js Learn: <https://nextjs.org/learn>
- 📘 Server e Client Components: <https://nextjs.org/docs/app/getting-started/server-and-client-components>
- 📘 Layouts e páginas: <https://nextjs.org/docs/app/getting-started/layouts-and-pages>
- 📘 Route Handlers: <https://nextjs.org/docs/app/getting-started/route-handlers>
- 📘 Mutating Data (Server Actions): <https://nextjs.org/docs/app/getting-started/mutating-data>
- 📘 Caching: <https://nextjs.org/docs/app/getting-started/caching>
- 📘 Metadata: <https://nextjs.org/docs/app/getting-started/metadata-and-og-images>
- 📘 `proxy.ts` (era middleware): <https://nextjs.org/docs/app/api-reference/file-conventions/proxy>
- 🗺️ Roadmap Next.js: <https://roadmap.sh/nextjs>
- 🧪 Coddy Next.js/React (prática interativa): <https://coddy.tech/>

> W3Schools não tem tutorial de Next.js. Aqui a doc oficial + o Next.js Learn
> cobrem melhor o assunto.

### Exercícios

1. Crie a página `/sobre` e um route handler `GET /api/health` que retorna `{ ok: true }`.
2. Explique por que `/produtos` precisa ser dinâmica.
3. Mova a ação de avançar pedido de `app/admin/pedidos/page.tsx` para um arquivo de actions separado.
4. No Coddy (trilha de Next.js/React), faça um exercício de rota/página ou componente e compare com a estrutura do `app/` deste projeto.

### 🛠️ Como aplicar

- Depois de criar `/sobre` e `/api/health`, rode `npm run build` e leia a tabela de rotas: os símbolos dizem o que saiu estático (○) e o que saiu dinâmico (ƒ).
- Em `/produtos`, remova `dynamic = 'force-dynamic'` e veja o build classificar a rota de outro jeito. Explique a diferença com base em cookies, headers ou dados mutáveis.
- Mova a action para `actions.ts` com `"use server"` no topo, importe na página e confirme que o formulário continua funcionando.
- Leia `proxy.ts` linha a linha e responda: o que ele faz antes de qualquer página renderizar?

---

## Semana 5 — Autenticação com NextAuth 5 e OAuth

**Conceitos:** OAuth 2.0/OIDC, fluxo de redirecionamento, JWT de sessão,
cookies `HttpOnly`, autorização por papel, `callbackUrl`.

**No projeto:** `lib/auth.ts`, `proxy.ts`, `app/admin/layout.tsx`,
`app/login/page.tsx`

### 📚 Documentação

- 📘 Auth.js (NextAuth 5): <https://authjs.dev/>
- 📘 Instalação com Next.js: <https://authjs.dev/getting-started/installation?framework=Next.js>
- 📘 OAuth no Auth.js: <https://authjs.dev/getting-started/authentication/oauth>
- 📘 OAuth 2.0: <https://oauth.net/2/>
- 📘 Como o OpenID Connect funciona: <https://openid.net/developers/how-connect-works/>
- 📘 JWT (introdução): <https://jwt.io/introduction>
- 📘 Cookies (MDN): <https://developer.mozilla.org/pt-BR/docs/Web/HTTP/Cookies>
- 📘 Google OAuth 2.0: <https://developers.google.com/identity/protocols/oauth2>
- 📘 OWASP Authentication Cheat Sheet: <https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html>
- 🗺️ Roadmap Backend (seção de autenticação): <https://roadmap.sh/backend>

### Exercícios

1. Desenhe o fluxo completo (usuário → Google → callback → cookie → sessão) em um diagrama.
2. Explique por que o admin é verificado duas vezes (proxy + layout).
3. O `isAdmin` do JWT só atualiza no login. Proponha uma forma de revogar na hora.

### 🛠️ Como aplicar

- Faça o diagrama com as setas numeradas e, em cada seta, anote o que viaja (código, token, cookie).
- No DevTools → Application → Cookies, inspecione a sessão: `HttpOnly`, `Secure`, `SameSite`, expiração.
- Teste defesa em profundidade: remova a checagem do `layout.tsx` e tente abrir `/admin`; depois remova o `proxy.ts` e repita. O que cada camada segura sozinha?
- Para revogar: pesquise no Auth.js o callback `jwt`/`session` e as estratégias de "session version" ou consulta ao banco. Escreva o tradeoff (latência vs. imediatismo).

---

## Semana 6 — Banco de dados com Firestore

**Conceitos:** banco NoSQL (coleções/documentos), Admin SDK, transações,
consultas por índice, regras de segurança, idempotência.

**No projeto:** `lib/firebase.ts`, `lib/pedidos.ts`, `lib/catalogo.ts`,
`scripts/seed-produtos.mjs`

### 📚 Documentação

- 📘 Firestore: <https://firebase.google.com/docs/firestore>
- 📘 Modelo de dados: <https://firebase.google.com/docs/firestore/data-model>
- 📘 Transações e batched writes: <https://firebase.google.com/docs/firestore/manage-data/transactions>
- 📘 Regras de segurança: <https://firebase.google.com/docs/firestore/security/get-started>
- 📘 Admin SDK (Node): <https://firebase.google.com/docs/admin/setup>
- 📘 Índices e consultas: <https://firebase.google.com/docs/firestore/query-data/indexing>
- 📘 Emulator Suite (para testar sem tocar em produção): <https://firebase.google.com/docs/emulator-suite>
- 🗺️ Roadmap Databases: <https://roadmap.sh/databases>
- 🎓 W3Schools Node.js (para o script de seed): <https://www.w3schools.com/nodejs/>
- 🧪 Coddy SQL (prática de consultas, útil como base): <https://coddy.tech/landing/sql>

### Exercícios

1. Explique a diferença entre `criarPedido` e `marcarPedidoPago` (por que o segundo é uma transação?).
2. Crie a coleção `cupons` com um script de seed e um campo `ativo`.
3. Escreva regras do Firestore negando tudo ao cliente e explique por que a loja continua funcionando.
4. No Coddy (SQL), pratique `SELECT`/`WHERE`/`JOIN` básicos e depois traduza mentalmente: como a mesma pergunta seria feita numa coleção do Firestore (consulta por campo, filtro, índice)?

### 🛠️ Como aplicar

- Leia `criarPedido` e `marcarPedidoPago` lado a lado e responda: o que acontece se dois pagamentos chegarem ao mesmo tempo?
- Suba o emulador (`firebase emulators:start`), rode o seed e abra o console do emulador para ver os documentos.
- Simule duas compras simultâneas do último item: a transação deve impedir estoque negativo.
- Aplique `allow read, write: if false;` e confirme que a loja segue funcionando. A resposta está em "Admin SDK ignora regras" — o servidor é a fronteira de confiança.

---

## Semana 7 — Pagamentos com Stripe

**Conceitos:** Checkout hospedado, `line_items`, metadados, webhook,
assinatura HMAC (`stripe-signature`), eventos assíncronos (Pix), idempotência,
máquina de estados do pedido.

**No projeto:** `app/api/pagamento/stripe/checkout/route.ts`,
`app/api/pagamento/stripe/webhook/route.ts`, `lib/validar-itens.ts`

### 📚 Documentação

- 📘 Stripe Docs: <https://docs.stripe.com/>
- 📘 Checkout: <https://docs.stripe.com/payments/checkout>
- 📘 Webhooks: <https://docs.stripe.com/webhooks>
- 📘 Stripe CLI: <https://docs.stripe.com/stripe-cli>
- 📘 Testes (cartões e eventos): <https://docs.stripe.com/testing>
- 📘 Idempotência: <https://docs.stripe.com/api/idempotent_requests>
- 📘 Pix com Stripe: <https://docs.stripe.com/payments/pix>
- 📘 Mercado Pago (comparação): <https://www.mercadopago.com.br/developers/pt/docs>
- 📘 HMAC (conceito): <https://en.wikipedia.org/wiki/HMAC>
- 🗺️ Roadmap Backend: <https://roadmap.sh/backend>

### Exercícios

1. Instale a CLI da Stripe e rode `stripe listen --forward-to localhost:3000/api/pagamento/stripe/webhook`.
2. Adicione um evento `checkout.session.expired` para cancelar o pedido.
3. Compare a rota do Mercado Pago (`app/api/pagamento/pix/`) com a da Stripe: o que muda?

### 🛠️ Como aplicar

- Faça uma compra de teste com o cartão `4242 4242 4242 4242` e acompanhe o evento chegar no terminal da CLI.
- Derrube o servidor, faça outra compra e reenvie o evento (`stripe events resend`): o pedido não pode ser pago duas vezes.
- Forje um webhook com `curl` sem a assinatura e confirme o 400. Depois altere um byte do payload assinado e confirme o 400 de novo.
- No Pix, anote onde o status deixa de ser a resposta síncrona e passa a ser o webhook: quem é a fonte da verdade?

---

## Semana 8 — Segurança de aplicações web

**Conceitos (OWASP aplicado):** IDOR, CSRF, XSS, injeção, gestão de segredos,
SSRF, dependências,"fronteira de confiança → controle ausente → impacto".

**No projeto:** todas as rotas em `app/api/`

### 📚 Documentação

- 📘 OWASP Top 10: <https://owasp.org/www-project-top-ten/>
- 📘 OWASP Cheat Sheet Series: <https://cheatsheetseries.owasp.org/>
- 📘 OWASP ASVS: <https://owasp.org/www-project-application-security-verification-standard/>
- 📘 IDOR: <https://cheatsheetseries.owasp.org/cheatsheets/Insecure_Direct_Object_Reference_Prevention_Cheat_Sheet.html>
- 📘 CSRF: <https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html>
- 📘 XSS: <https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html>
- 📘 SSRF: <https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html>
- 📘 Gestão de segredos: <https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html>
- 📘 Segurança web na MDN: <https://developer.mozilla.org/pt-BR/docs/Web/Security>
- 🗺️ Roadmap Cyber Security: <https://roadmap.sh/cyber-security>
- 🎓 W3Schools Cyber Security: <https://www.w3schools.com/cybersecurity/>
- 🧪 PortSwigger Web Security Academy (labs grátis): <https://portswigger.net/web-security>
- 🧪 LabEx Cybersecurity (labs práticos): <https://labex.io/learn/cybersecurity>
- 📘 `npm audit`: <https://docs.npmjs.com/cli/v11/commands/npm-audit>

### Exercícios

1. Tente quebrar a própria loja: consultar pedido de outro ID, enviar preço adulterado, forjar webhook, abrir `/admin` sem login. Anote o que acontece.
2. Escolha um achado e escreva: atacante, caminho no código, controle ausente, impacto, correção.
3. Rode `npm audit` e avalie os avisos (com aprovação, pois envia dados).

### 🛠️ Como aplicar

- Monte uma tabela de testes: **ataque | como fiz | resultado esperado | resultado obtido | veredito**.
- Use `curl`/DevTools e duas contas diferentes para testar IDOR de verdade.
- Escolha **um** achado e escreva o relatório no formato acima, com link para a linha do código.
- Rode `npm audit --production` e classifique os avisos: explorável no meu contexto? só em dev? Sem saída, atualize e rode os testes.
- Termine com a pergunta-chave: qual é a fronteira de confiança aqui e qual controle está faltando?

---

## Semana 9 — DevOps: Git, GitHub e Vercel

**Conceitos:** branches, PR, tags anotadas, releases, GitHub Actions, deploy
preview vs produção, variáveis de ambiente por ambiente.

**No projeto:** `.github/workflows/ci.yml`, `.gitattributes`, `DEPLOY.md`

### 📚 Documentação

- 📘 Pro Git (pt-BR): <https://git-scm.com/book/pt-br/v2>
- 📘 GitHub Docs (pt-BR): <https://docs.github.com/pt>
- 📘 GitHub Actions: <https://docs.github.com/pt/actions>
- 📘 Vercel Docs: <https://vercel.com/docs>
- 📘 Variáveis de ambiente na Vercel: <https://vercel.com/docs/environment-variables>
- 📘 Deployments (preview e produção): <https://vercel.com/docs/deployments>
- 🎓 W3Schools Git: <https://www.w3schools.com/git/>
- 🗺️ Roadmap DevOps: <https://roadmap.sh/devops>
- 🧪 LabEx Linux (labs práticos): <https://labex.io/learn/linux>
- 🧪 LabEx DevOps (labs práticos): <https://labex.io/learn/devops>
- 🧪 Coddy Git (prática interativa): <https://coddy.tech/landing/git>
- 📘 SemVer (pt-BR): <https://semver.org/lang/pt-BR/>
- 📘 Conventional Commits (pt-BR): <https://www.conventionalcommits.org/pt-br/v1.0.0/>

### Exercícios

1. Abra um Pull Request usando o template e veja o CI rodar.
2. Quebre o CI de propósito (um erro de tipo) e conserte.
3. Crie a tag `v1.0.1` e uma Release no GitHub.
4. No Coddy (Git), pratique o fluxo de branch/commit/merge num exercício rápido antes de repetir o mesmo fluxo no repositório real.

### 🛠️ Como aplicar

- Crie uma branch `feat/...`, faça commits pequenos e convencionais, abra o PR e leia o log do workflow linha por linha.
- Quebre o `tsc --noEmit` de propósito, veja o check vermelho e conserte com um commit novo (não com force-push).
- Crie a tag anotada (`git tag -a v1.0.1 -m "..."`) e a Release com notas.
- Na Vercel, compare o deploy de preview do PR com o de produção. Troque uma env var só em Preview e observe.
- Se o Git ainda estiver inseguro, use o Coddy Git como aquecimento antes de mexer no repositório da loja.

---

## Semana 10 — Testes (a maior lacuna do projeto hoje)

**Conceitos:** testes unitários, de integração e E2E; mocks; TDD.

**Proposta:** instalar `vitest` + `@testing-library/react` e `playwright`.

### 📚 Documentação

- 📘 Vitest: <https://vitest.dev/guide/>
- 📘 React Testing Library: <https://testing-library.com/docs/react-testing-library/intro/>
- 📘 Playwright: <https://playwright.dev/docs/intro>
- 📘 Playwright — boas práticas: <https://playwright.dev/docs/best-practices>
- 📘 MSW (mock de rede): <https://mswjs.io/docs/>
- 📘 Testing Trophy (Kent C. Dodds): <https://kentcdodds.com/blog/the-testing-trophy-and-testing-classifications>
- 📘 Testando Next.js com Vitest e Playwright: <https://nextjs.org/docs/app/guides/testing>
- 🗺️ Roadmap QA: <https://roadmap.sh/qa>
- 🎓 W3Schools Playwright: <https://www.w3schools.com/playwright/>

### Exercícios

1. Teste `validarItens` (itens válidos, id inexistente, quantidade negativa, preço > teto).
2. Teste `marcarPedidoPago` duas vezes (idempotência).
3. E2E com Playwright: login → carrinho → checkout Stripe de teste → pedido aparece em `/pedidos`.

### 🛠️ Como aplicar

- Comece pelo teste mais fácil: `validarItens` é função pura. Escreva a tabela de casos antes do código (TDD de verdade).
- Para idempotência, mocke o Stripe/Firestore e chame `marcarPedidoPago` duas vezes com o mesmo evento; o segundo não pode alterar nada.
- No E2E, use `data-testid` só quando o papel/label não resolver. Rode com `--trace on-first-retry` e abra o report quando falhar.
- Regra de bolso: unitário para regra de negócio, integração para fronteira (webhook → banco), E2E para o caminho do dinheiro.

---

## Projeto final (portfólio)

Depois das 10 semanas, escolha uma evolução e entregue de ponta a ponta:

1. **Multi-tenant:** cada loja com seus produtos (Firestore + regras).
2. **Cupons de desconto** com validação atômica no servidor.
3. **E-mail transacional** de confirmação (Resend/SendGrid) disparado no webhook.

Sugestão de links:

- 📘 Multi-tenant no Next.js: <https://nextjs.org/docs/app/guides/multi-tenant>
- 📘 Transações no Firestore: <https://firebase.google.com/docs/firestore/manage-data/transactions>
- 📘 Resend: <https://resend.com/docs>
- 📘 SendGrid: <https://docs.sendgrid.com/>

Entregáveis: PR com testes, README atualizado e um parágrafo explicando o tradeoff principal da solução.

---

## Como estudar (método)

1. Leia o arquivo inteiro sem pressa.
2. Explique em voz alta o que ele faz antes de olhar de novo.
3. Quebre alguma coisa e conserte.
4. Escreva um teste ou uma anotação no seu diário de estudo.

**Diário de estudo (modelo por semana):**

| O que li | O que quebrou | O que aprendi | Dúvida aberta |
|---|---|---|---|
| | | | |

**Critério de "aprendi":** conseguir explicar, sem olhar o código, por que o
preço é recalculado no servidor, por que o webhook valida assinatura e por que o
admin é checado duas vezes.

## Recursos que servem para tudo

- MDN Web Docs: <https://developer.mozilla.org/pt-BR/>
- roadmap.sh: <https://roadmap.sh/>
- W3Schools: <https://www.w3schools.com/>
- JavaScript.info: <https://javascript.info/>
- freeCodeCamp: <https://www.freecodecamp.org/learn>
- web.dev (performance e boas práticas): <https://web.dev/>
- LabEx (labs práticos de programação, Linux, DevOps e segurança): <https://labex.io/learn>
- Coddy (prática interativa de programação, do básico a projetos): <https://coddy.tech/>

> **Dica:** W3Schools é bom para consulta rápida e exercício; quando a dúvida
> for "por quê" e não "como", vá para a documentação oficial ou para a MDN.
