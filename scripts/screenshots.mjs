import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const OUT_DIR = 'docs/screenshots';
const PORT = 4173;
const BASE = process.env.SCREENSHOT_BASE_URL ?? `http://127.0.0.1:${PORT}`;

async function serverIsUp() {
  try {
    const response = await fetch(BASE);
    return response.ok;
  } catch {
    return false;
  }
}

/** Sobe um Vite próprio (sem depender de outro terminal aberto). */
async function ensureServer() {
  if (await serverIsUp()) return null;

  const server = spawn(
    process.execPath,
    [
      'node_modules/vite/bin/vite.js',
      '--host',
      '127.0.0.1',
      '--port',
      String(PORT),
      '--strictPort',
      '--bypass-lock',
    ],
    { stdio: 'ignore' },
  );

  for (let attempt = 0; attempt < 120; attempt += 1) {
    if (await serverIsUp()) return server;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  server.kill();
  throw new Error('O servidor de desenvolvimento não subiu a tempo.');
}

/** Converte uma data local em chave YYYY-MM-DD (mesma regra do app). */
function dateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function at(dayOffset, hour, minute) {
  const date = new Date();
  date.setDate(date.getDate() + dayOffset);
  date.setHours(hour, minute, 0, 0);
  return date;
}

function session(id, dayOffset, hour, taskId) {
  const started = at(dayOffset, hour, 10);
  return {
    id,
    taskId,
    mode: 'focus',
    plannedSeconds: 1500,
    startedAt: started.toISOString(),
    endedAt: new Date(started.getTime() + 1500_000).toISOString(),
    pausedSeconds: 0,
    actualSeconds: 1500,
    status: 'completed',
  };
}

const today = dateKey(new Date());
const yesterday = dateKey(at(-1, 12, 0));

const routineItems = [
  {
    id: 'routine-leitura',
    title: 'Ler 20 páginas',
    notes: 'Filosofia ou ficção, sem pressa.',
    weekdays: [0, 1, 2, 3, 4, 5, 6],
    scheduledTime: '08:00',
    estimatedPomodoros: 1,
    active: true,
    createdAt: at(-20, 9, 0).toISOString(),
  },
  {
    id: 'routine-ingles',
    title: 'Estudar inglês',
    notes: 'Vocabulário e escuta ativa.',
    weekdays: [1, 2, 3, 4, 5],
    scheduledTime: '19:00',
    estimatedPomodoros: 2,
    active: true,
    createdAt: at(-18, 9, 0).toISOString(),
  },
  {
    id: 'routine-treino',
    title: 'Treinar',
    weekdays: [1, 3, 5],
    scheduledTime: '07:00',
    estimatedPomodoros: 1,
    active: true,
    createdAt: at(-15, 9, 0).toISOString(),
  },
  {
    id: 'routine-diario',
    title: 'Escrever no diário',
    weekdays: [0, 2, 4, 6],
    scheduledTime: '21:30',
    estimatedPomodoros: 1,
    active: false,
    createdAt: at(-12, 9, 0).toISOString(),
  },
];

const dailyTasks = [
  {
    id: 'task-leitura',
    routineItemId: 'routine-leitura',
    date: today,
    title: 'Ler 20 páginas',
    status: 'done',
    completedAt: at(0, 8, 45).toISOString(),
    pomodorosDone: 1,
    estimatedPomodoros: 1,
    scheduledTime: '08:00',
  },
  {
    id: 'task-ingles',
    routineItemId: 'routine-ingles',
    date: today,
    title: 'Estudar inglês',
    status: 'done',
    completedAt: at(0, 10, 30).toISOString(),
    pomodorosDone: 2,
    estimatedPomodoros: 2,
    scheduledTime: '19:00',
  },
  {
    id: 'task-treino',
    routineItemId: 'routine-treino',
    date: today,
    title: 'Treinar',
    status: 'pending',
    pomodorosDone: 0,
    estimatedPomodoros: 1,
    scheduledTime: '07:00',
  },
  {
    id: 'task-diario',
    routineItemId: 'routine-diario',
    date: today,
    title: 'Escrever no diário',
    status: 'pending',
    pomodorosDone: 0,
    estimatedPomodoros: 1,
    scheduledTime: '21:30',
  },
  {
    id: 'task-ontem',
    date: yesterday,
    title: 'Revisar anotações',
    status: 'done',
    completedAt: at(-1, 18, 0).toISOString(),
    pomodorosDone: 1,
    estimatedPomodoros: 1,
  },
];

const sessions = [
  // Hoje: 3 concluídas + uma em andamento.
  session('s-0a', 0, 8, 'task-leitura'),
  session('s-0b', 0, 9, 'task-ingles'),
  session('s-0c', 0, 10, 'task-ingles'),
  ...[1, 2, 3, 4, 5, 6].flatMap((offset) => [
    session(`s-${offset}a`, -offset, 8, undefined),
    session(`s-${offset}b`, -offset, 9, undefined),
    session(`s-${offset}c`, -offset, 10, undefined),
  ]),
];

const now = Date.now();
const activeSession = {
  id: 's-active',
  taskId: 'task-treino',
  mode: 'focus',
  plannedSeconds: 1500,
  startedAt: new Date(now - 11 * 60 * 1000).toISOString(),
  pausedSeconds: 0,
  status: 'running',
};

const appData = {
  schemaVersion: 1,
  updatedAt: new Date(now).toISOString(),
  profile: { name: 'Allan' },
  settings: {
    focusMinutes: 25,
    shortBreakMinutes: 5,
    longBreakMinutes: 15,
    longBreakEvery: 4,
    autoStartBreaks: false,
    autoStartFocus: false,
    sound: true,
    dailyGoalPomodoros: 4,
  },
  routineItems,
  dailyTasks,
  sessions: [activeSession, ...sessions],
};

const quote = {
  text: 'Assim, permanecem agora estes três: a fé, a esperança e o amor. O maior deles, porém, é o amor.',
  author: 'Apóstolo Paulo',
  source: '1 Coríntios 13:13',
  language: 'pt',
  origin: 'Bible',
};

// Executada dentro do navegador: recebe os dados como argumento, pois o
// Playwright serializa esta função e o escopo do Node não fica disponível.
const seed = ({ data, quote: seededQuote }) => {
  localStorage.setItem(
    'beman.app.v1',
    JSON.stringify({ state: { data }, version: 1 }),
  );
  localStorage.setItem(
    'beman.quote.v1',
    JSON.stringify({
      state: {
        quote: seededQuote,
        category: 'bible',
        lastFetchedAt: Date.now(),
      },
      version: 1,
    }),
  );
};

async function shoot(
  browser,
  { name, path, viewport, isMobile = false, heading, text },
) {
  const context = await browser.newContext({
    viewport,
    isMobile,
    hasTouch: isMobile,
    deviceScaleFactor: isMobile ? 2 : 1,
    reducedMotion: 'reduce',
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
  });
  await context.addInitScript(seed, { data: appData, quote });
  const page = await context.newPage();

  await page.goto(`${BASE}${path}`, { waitUntil: 'domcontentloaded' });
  await page.locator('h1').first().waitFor({ state: 'visible' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(600);

  // Falha cedo se a página não renderizou o esperado (evita captura em branco).
  if (heading) {
    const actual = (await page.locator('h1').first().textContent()) ?? '';
    if (!actual.includes(heading)) {
      throw new Error(`Esperava "${heading}" em ${path}, encontrei "${actual}".`);
    }
  }
  if (text) {
    const texts = Array.isArray(text) ? text : [text];
    for (const value of texts) {
      await page.getByText(value, { exact: false }).first().waitFor({
        state: 'visible',
        timeout: 5000,
      });
    }
  }

  await page.screenshot({ path: `${OUT_DIR}/${name}.png` });
  await context.close();
}

await mkdir(OUT_DIR, { recursive: true });

const server = await ensureServer();
const browser = await chromium.launch();

try {
  await shoot(browser, {
    name: 'hoje',
    path: '/',
    viewport: { width: 1440, height: 960 },
    text: ['Rotina de hoje', 'Ler 20 páginas', 'Foco em andamento'],
  });
  await shoot(browser, {
    name: 'foco',
    path: '/focus',
    viewport: { width: 1440, height: 960 },
    heading: 'Foco',
    text: ['Em andamento', 'Treinar'],
  });
  await shoot(browser, {
    name: 'rotina',
    path: '/routine',
    viewport: { width: 1440, height: 960 },
    heading: 'Rotina',
    text: ['Ler 20 páginas', 'Estudar inglês'],
  });
  await shoot(browser, {
    name: 'historico',
    path: '/history',
    viewport: { width: 1440, height: 960 },
    heading: 'Histórico',
    text: ['Sessões recentes', 'registros'],
  });
  await shoot(browser, {
    name: 'citacoes',
    path: '/quotes',
    viewport: { width: 1440, height: 960 },
    heading: 'Citações',
    text: 'Apóstolo Paulo',
  });
  await shoot(browser, {
    name: 'mobile-hoje',
    path: '/',
    viewport: { width: 390, height: 844 },
    isMobile: true,
    text: ['Rotina de hoje', 'Ler 20 páginas'],
  });
} finally {
  await browser.close();
  server?.kill();
}

console.log(`Capturas salvas em ${OUT_DIR}/`);
