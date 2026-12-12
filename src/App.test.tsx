// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.reject(new Error('offline'))),
  );
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => {
    root.unmount();
  });
  container.remove();
  vi.unstubAllGlobals();
  window.history.replaceState({}, '', '/');
});

describe('App', () => {
  it('renders the shell, today page and quote fallback state', async () => {
    await act(async () => {
      root.render(<App />);
      await Promise.resolve();
    });

    expect(container.textContent).toContain('Beman');
    expect(container.textContent).toContain('Rotina de hoje');
    expect(container.textContent).toContain('Citações');
    expect(container.textContent).toContain('Citação');
  });

  it('navigates to the focus page', async () => {
    await act(async () => {
      root.render(<App />);
      await Promise.resolve();
    });

    const focusLink = container.querySelector<HTMLAnchorElement>(
      'a[href="/focus"]',
    );
    expect(focusLink).not.toBeNull();

    await act(async () => {
      focusLink?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await Promise.resolve();
    });

    expect(container.textContent).toContain('Iniciar uma sessão');
    expect(container.textContent).toContain('Pomodoro');
  });

  it('shows the account panel in settings', async () => {
    await act(async () => {
      root.render(<App />);
      await Promise.resolve();
    });

    const settingsLink = container.querySelector<HTMLAnchorElement>(
      'a[href="/settings"]',
    );
    expect(settingsLink).not.toBeNull();

    await act(async () => {
      settingsLink?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await Promise.resolve();
    });

    expect(container.textContent).toContain('Conta e nuvem');

    const hasLoginForm =
      container.querySelector('input[type="email"]') !== null;
    const hasDisabledNote = Boolean(
      container.textContent?.includes('ainda não está configurada'),
    );

    expect(hasLoginForm || hasDisabledNote).toBe(true);
  });

  it('renders a deep link directly, without a hash', async () => {
    window.history.replaceState({}, '', '/focus');

    await act(async () => {
      root.render(<App />);
      await Promise.resolve();
    });

    expect(container.textContent).toContain('Iniciar uma sessão');
  });
});
