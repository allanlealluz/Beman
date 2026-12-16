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

test('gerencia tarefa com data, links e mostra recursos na rotina, hoje e foco', async ({
  page,
}) => {
  await page.goto('/routine');
  await expect(
    page.getByRole('heading', { name: 'Tarefas com data' }),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Nova tarefa com data' }).click();

  const now = new Date();
  const dateKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const editor = page.locator('.dated-editor');

  await editor.getByLabel('Tarefa', { exact: true }).fill('Revisar SQL');
  await editor.getByLabel('Data', { exact: true }).fill(dateKey);
  await editor.getByLabel('Pomodoros estimados').fill('2');
  await page.getByRole('button', { name: 'Adicionar link' }).click();
  await page.getByLabel('Nome do link 1').fill('Roadmap.sh — Frontend');
  await page.getByLabel('URL do link 1').fill('roadmap.sh/frontend');
  await editor.getByRole('button', { name: 'Adicionar tarefa com data' }).click();

  await expect(page.getByText('Tarefa com data adicionada.')).toBeVisible();

  const panel = page.locator('.dated-panel');
  await expect(
    panel.getByRole('heading', { name: 'Revisar SQL' }),
  ).toBeVisible();
  const roadmap = panel.getByRole('link', { name: 'Roadmap.sh — Frontend' });
  await expect(roadmap).toHaveAttribute(
    'href',
    'https://roadmap.sh/frontend',
  );
  await expect(roadmap).toHaveAttribute('target', '_blank');
  await expect(roadmap).toHaveAttribute('rel', 'noopener noreferrer');

  // Edição: valida link inválido, troca o título e adiciona outro link.
  await panel.getByRole('button', { name: 'Editar tarefa Revisar SQL' }).click();
  await editor.getByLabel('Tarefa', { exact: true }).fill('Revisar SQL JOIN');
  await page.getByRole('button', { name: 'Adicionar link' }).click();
  await page.getByLabel('Nome do link 2').fill('Perigo');
  await page.getByLabel('URL do link 2').fill('javascript:alert(1)');
  await editor.getByRole('button', { name: 'Salvar alterações' }).click();
  await expect(editor.locator('.form-error')).toContainText(
    'http:// ou https://',
  );

  await page.getByRole('button', { name: 'Remover link 2' }).click();
  await page.getByRole('button', { name: 'Adicionar link' }).click();
  await page.getByLabel('Nome do link 2').fill('SQLBolt');
  await page.getByLabel('URL do link 2').fill('https://sqlbolt.com');
  await editor.getByRole('button', { name: 'Salvar alterações' }).click();

  await expect(page.getByText('Tarefa com data atualizada.')).toBeVisible();
  await expect(
    panel.getByRole('heading', { name: 'Revisar SQL JOIN' }),
  ).toBeVisible();
  await expect(panel.getByRole('link', { name: 'SQLBolt' })).toBeVisible();

  // Hoje mostra a tarefa e os links da tarefa com data.
  await page
    .locator('.sidebar-nav')
    .getByRole('link', { name: 'Hoje', exact: true })
    .click();
  const todayPanel = page.locator('.tasks-panel');
  await expect(
    todayPanel.getByRole('heading', { name: 'Revisar SQL JOIN' }),
  ).toBeVisible();
  await expect(
    todayPanel.getByRole('link', { name: 'Roadmap.sh — Frontend' }),
  ).toBeVisible();

  // Durante o foco, os recursos ficam visíveis e abrem em nova aba.
  await todayPanel
    .getByRole('button', { name: 'Iniciar foco em Revisar SQL JOIN' })
    .click();
  await expect(page.getByText('Em andamento', { exact: true })).toBeVisible();
  await expect(
    page
      .getByRole('group', { name: 'Recursos desta tarefa' })
      .getByRole('link', { name: 'SQLBolt' }),
  ).toBeVisible();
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
