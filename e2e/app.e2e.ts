import { expect, test } from '@playwright/test';

test('cria rotina, conclui tarefa e registra uma sessão de foco', async ({
  page,
}) => {
  await page.goto('/');
  const nav = page.locator('.sidebar-nav');

  await expect(
    page.getByRole('heading', { name: 'Rotina de hoje' }),
  ).toBeVisible();

  // Cria um item que vale todos os dias (o teste não depende do dia da semana).
  await nav.getByRole('link', { name: 'Rotina', exact: true }).click();
  await page.getByRole('button', { name: 'Novo item' }).click();
  await page.getByLabel('Tarefa', { exact: true }).fill('Escrever o README');
  await page.getByRole('button', { name: 'Dom', exact: true }).click();
  await page.getByRole('button', { name: 'Sáb', exact: true }).click();
  await page.getByRole('button', { name: 'Adicionar à rotina' }).click();

  await expect(page.getByText('Item adicionado à rotina.')).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Escrever o README' }),
  ).toBeVisible();

  // A tarefa do dia foi gerada e pode ser concluída.
  await nav.getByRole('link', { name: 'Hoje', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Escrever o README' }),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Concluir tarefa' }).click();
  await expect(page.getByText('Concluída', { exact: true })).toBeVisible();

  // Sessão de foco completa: iniciar, pausar, retomar e concluir.
  await nav.getByRole('link', { name: 'Foco', exact: true }).click();
  await page.getByRole('button', { name: /Iniciar foco de 25 min/ }).click();
  await expect(page.getByText('Em andamento', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Pausar' }).click();
  await expect(page.getByText('Pausada', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Retomar' }).click();
  await page.getByRole('button', { name: 'Concluir agora' }).click();
  await expect(
    page.getByText('Sessão concluída e registrada no histórico.'),
  ).toBeVisible();
  await expect(page.getByText('1 registrada')).toBeVisible();

  await nav.getByRole('link', { name: 'Histórico', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Histórico' }),
  ).toBeVisible();
});

test('mostra o resumo ao terminar o foco e oferece pausas', async ({ page }) => {
  await page.addInitScript(() => {
    const now = Date.now();
    const date = new Date(now);
    const dateKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

    const data = {
      schemaVersion: 1,
      updatedAt: new Date(now).toISOString(),
      profile: { name: '' },
      settings: {
        focusMinutes: 25,
        shortBreakMinutes: 5,
        longBreakMinutes: 15,
        longBreakEvery: 4,
        autoStartBreaks: false,
        autoStartFocus: false,
        sound: false,
        dailyGoalPomodoros: 4,
      },
      routineItems: [],
      dailyTasks: [
        {
          id: 'task-1',
          date: dateKey,
          title: 'Estudar',
          status: 'pending',
          pomodorosDone: 1,
          estimatedPomodoros: 4,
        },
      ],
      sessions: [
        {
          id: 'expiring',
          taskId: 'task-1',
          mode: 'focus',
          plannedSeconds: 1500,
          startedAt: new Date(now - 1_501_000).toISOString(),
          pausedSeconds: 0,
          status: 'running',
        },
      ],
    };

    localStorage.setItem(
      'beman.app.v1',
      JSON.stringify({ state: { data }, version: 1 }),
    );
  });

  await page.goto('/focus');

  await expect(
    page.getByText('Foco concluído', { exact: true }),
  ).toBeVisible({ timeout: 5000 });
  await expect(
    page.locator('.focus-complete-meta').filter({ hasText: '2/4 pomodoros' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: /Pausa curta · 5 min/ }),
  ).toBeVisible();

  await page.getByRole('button', { name: /Pausa curta · 5 min/ }).click();
  await expect(page.locator('.mode-pill')).toContainText('Pausa curta');
});

test('abre rotas diretas sem hash (deep links)', async ({ page }) => {
  await page.goto('/settings');
  await expect(page.getByRole('heading', { name: 'Ajustes' })).toBeVisible();
  await expect(page.getByText('Conta e nuvem')).toBeVisible();

  await page.goto('/history');
  await expect(
    page.getByRole('heading', { name: 'Histórico' }),
  ).toBeVisible();
});
