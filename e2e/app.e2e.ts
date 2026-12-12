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

test('abre rotas diretas sem hash (deep links)', async ({ page }) => {
  await page.goto('/settings');
  await expect(page.getByRole('heading', { name: 'Ajustes' })).toBeVisible();
  await expect(page.getByText('Conta e nuvem')).toBeVisible();

  await page.goto('/history');
  await expect(
    page.getByRole('heading', { name: 'Histórico' }),
  ).toBeVisible();
});
