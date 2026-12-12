export class HttpError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(`HTTP ${status}`);
    this.name = 'HttpError';
    this.status = status;
  }
}

export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

interface FetchJsonOptions {
  timeoutMs?: number;
  retries?: number;
}

export async function fetchJSON<T>(
  url: string,
  options: FetchJsonOptions = {},
): Promise<T> {
  const { timeoutMs = 9000, retries = 1 } = options;
  let lastError: unknown;

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });

      if (!response.ok) {
        if (attempt < retries && (response.status === 429 || response.status >= 500)) {
          await delay(500 * (attempt + 1));
          continue;
        }
        throw new HttpError(response.status);
      }

      const text = await response.text();
      try {
        return JSON.parse(text) as T;
      } catch {
        throw new Error('Resposta inválida da API');
      }
    } catch (error) {
      lastError = error;
      if (attempt >= retries) throw error;
      await delay(500 * (attempt + 1));
    } finally {
      window.clearTimeout(timer);
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('Falha ao consultar a API');
}
