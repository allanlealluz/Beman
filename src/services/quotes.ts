import type { Quote, WikiQuoteRecord } from '../domain/quotes';
import {
  parseWikiquotePage,
  quoteMatches,
  termsFromKeyword,
} from '../domain/quotes';
import { getCache, getStaleCache, setCache } from './cache';
import { delay, fetchJSON, HttpError } from './http';

const BIBLE_BOOKS = 'PSA,PRO,ECC,ISA,JER,DEU,MAT,ROM,PHP,2TI,JAS';
const BIBLE_URL = `https://bible-api.com/data/bpm/random/${BIBLE_BOOKS}`;
const BIBLE_FALLBACK_URL = 'https://bible-api.com/data/bpm/random';
const DUMMY_LIST_URL = 'https://dummyjson.com/quotes?limit=0';
const DUMMY_RANDOM_URL = 'https://dummyjson.com/quotes/random';
const MYMEMORY_URL = 'https://api.mymemory.translated.net/get';

const STOIC_PAGES = ['Marco Aurélio', 'Sêneca', 'Epicteto'];
const NIETZSCHE_PAGE = 'Friedrich Nietzsche';

const WIKI_TTL = 7 * 24 * 60 * 60 * 1000;
const DUMMY_TTL = 12 * 60 * 60 * 1000;
const TRANSLATION_TTL = 30 * 24 * 60 * 60 * 1000;

interface WikiResponse {
  parse?: {
    title?: string;
    wikitext?: string;
  };
  error?: {
    info?: string;
  };
}

interface BibleResponse {
  random_verse?: {
    book: string;
    chapter: number;
    verse: number;
    text: string;
  };
}

interface DummyQuote {
  quote: string;
  author: string;
}

interface DummyListResponse {
  quotes?: DummyQuote[];
}

interface MyMemoryResponse {
  responseData?: {
    translatedText?: string;
  };
  responseStatus?: number | string;
  quotaFinished?: boolean;
}

let wikiQueue: Promise<unknown> = Promise.resolve();

function enqueueWiki<T>(task: () => Promise<T>): Promise<T> {
  const run = wikiQueue.then(
    () => delay(350).then(task),
    () => delay(350).then(task),
  );
  wikiQueue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

async function fetchWikiPage(url: string): Promise<WikiResponse> {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await fetchJSON<WikiResponse>(url, {
        timeoutMs: 12000,
        retries: 0,
      });
    } catch (error) {
      if (error instanceof HttpError && error.status === 429 && attempt < 2) {
        await delay(1200 * (attempt + 1));
        continue;
      }
      throw error;
    }
  }

  throw new Error('Wikiquote indisponível no momento.');
}

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]];
  }
  return copy;
}

function pick<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function decodeHtml(value: string): string {
  if (typeof DOMParser === 'undefined') return value;
  return (
    new DOMParser().parseFromString(value, 'text/html').documentElement
      .textContent ?? value
  );
}

function splitText(text: string, maxLength = 400): string[] {
  if (text.length <= maxLength) return [text];

  const sentences = text.match(/[^.!?;]+[.!?;]*\s*/g) ?? [text];
  const chunks: string[] = [];
  let current = '';

  for (const sentence of sentences) {
    if ((current + sentence).length > maxLength && current) {
      chunks.push(current.trim());
      current = sentence;
    } else {
      current += sentence;
    }
  }

  if (current.trim()) chunks.push(current.trim());

  const result: string[] = [];
  for (const chunk of chunks) {
    if (chunk.length <= maxLength) {
      result.push(chunk);
      continue;
    }

    let start = 0;
    while (start < chunk.length) {
      let end = Math.min(chunk.length, start + maxLength);
      if (end < chunk.length) {
        const lastSpace = chunk.lastIndexOf(' ', end);
        if (lastSpace > start + maxLength * 0.6) end = lastSpace;
      }
      const part = chunk.slice(start, end).trim();
      if (part) result.push(part);
      start = end;
    }
  }

  return result;
}

async function translateText(
  text: string,
  from: string,
  to: string,
): Promise<string> {
  const cacheKey = `translation:${from}:${to}:${text}`;
  const cached = getCache<string>(cacheKey);
  if (cached) return cached;

  const translatedParts: string[] = [];

  for (const part of splitText(text)) {
    const params = new URLSearchParams({
      q: part,
      langpair: `${from}|${to}`,
    });
    const data = await fetchJSON<MyMemoryResponse>(`${MYMEMORY_URL}?${params}`, {
      timeoutMs: 10000,
      retries: 0,
    });
    const translated = data.responseData?.translatedText;

    if (
      Number(data.responseStatus) !== 200 ||
      !translated ||
      data.quotaFinished ||
      /MYMEMORY WARNING/i.test(translated)
    ) {
      throw new Error('Tradução indisponível');
    }

    translatedParts.push(decodeHtml(translated));
  }

  const result = translatedParts.join(' ');
  setCache(cacheKey, result, TRANSLATION_TTL);
  return result;
}

async function translateQuote(quote: Quote): Promise<Quote> {
  if (quote.language === 'pt') return quote;

  try {
    const translated = await translateText(quote.text, 'en', 'pt-BR');
    return {
      ...quote,
      text: translated,
      translated: true,
      source: `${quote.source} — traduzido do inglês`,
    };
  } catch {
    return {
      ...quote,
      translated: false,
      source: `${quote.source} — original em inglês`,
    };
  }
}

export async function getBibleQuote(): Promise<Quote> {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const url = attempt < 2 ? BIBLE_URL : BIBLE_FALLBACK_URL;
    try {
      const data = await fetchJSON<BibleResponse>(url, {
        timeoutMs: 9000,
        retries: 0,
      });
      const verse = data.random_verse;
      if (!verse) continue;

      const text = verse.text.replace(/\s+/g, ' ').trim();
      if (text.length < 30) continue;

      return {
        text,
        author: `Bíblia — ${verse.book} ${verse.chapter}:${verse.verse}`,
        source: 'Bíblia Sagrada (BPM)',
        language: 'pt',
        origin: 'Bible',
      };
    } catch {
      // Try the next variant.
    }
  }

  throw new Error('Não foi possível buscar um versículo agora.');
}

async function getDummyQuotes(): Promise<DummyQuote[]> {
  const cacheKey = 'dummy:quotes';
  const cached = getCache<DummyQuote[]>(cacheKey);
  if (cached) return cached;

  try {
    const data = await fetchJSON<DummyListResponse>(DUMMY_LIST_URL, {
      timeoutMs: 12000,
      retries: 0,
    });
    const quotes = (data.quotes ?? []).filter((item) => item.quote?.trim());
    if (!quotes.length) throw new Error('Lista vazia');
    setCache(cacheKey, quotes, DUMMY_TTL);
    return quotes;
  } catch (error) {
    const stale = getStaleCache<DummyQuote[]>(cacheKey);
    if (stale?.length) return stale;
    throw error;
  }
}

export async function getDummyQuote(): Promise<Quote> {
  const data = await fetchJSON<DummyQuote>(DUMMY_RANDOM_URL, {
    timeoutMs: 9000,
    retries: 0,
  });

  if (!data.quote?.trim()) {
    throw new Error('Citação indisponível');
  }

  return translateQuote({
    text: data.quote.trim(),
    author: data.author?.trim() || 'Autor desconhecido',
    source: 'DummyJSON',
    language: 'en',
    origin: 'DummyJSON',
  });
}

async function getWikiQuotes(page: string): Promise<WikiQuoteRecord[]> {
  const cacheKey = `wiki:pt:${page}`;
  const cached = getCache<WikiQuoteRecord[]>(cacheKey);
  if (cached) return cached;

  return enqueueWiki(async () => {
    const cachedInsideQueue = getCache<WikiQuoteRecord[]>(cacheKey);
    if (cachedInsideQueue) return cachedInsideQueue;

    try {
      const url =
        `https://pt.wikiquote.org/w/api.php?action=parse&page=${encodeURIComponent(page)}` +
        '&prop=wikitext&redirects=1&format=json&formatversion=2&origin=*';
      const data = await fetchWikiPage(url);

      if (!data.parse?.wikitext) {
        throw new Error(data.error?.info ?? 'Página indisponível');
      }

      const records = parseWikiquotePage(
        data.parse.wikitext,
        data.parse.title ?? page,
      );

      if (!records.length) throw new Error('Nenhuma frase encontrada');

      setCache(cacheKey, records, WIKI_TTL);
      return records;
    } catch (error) {
      const stale = getStaleCache<WikiQuoteRecord[]>(cacheKey);
      if (stale?.length) return stale;
      throw error;
    }
  });
}

function wikiRecordToQuote(
  record: WikiQuoteRecord,
  page: string,
): Quote {
  return {
    text: record.text,
    author: record.author || page,
    source: record.work ? `${record.work} · Wikiquote` : 'Wikiquote',
    language: 'pt',
    origin: 'Wikiquote',
  };
}

async function getWikiQuote(pages: string[]): Promise<Quote> {
  let lastError: unknown;

  for (const page of shuffle(pages)) {
    try {
      const records = await getWikiQuotes(page);
      if (records.length) {
        return wikiRecordToQuote(pick(records), page);
      }
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('Não foi possível buscar uma frase no Wikiquote.');
}

export async function getStoicQuote(): Promise<Quote> {
  return getWikiQuote(STOIC_PAGES);
}

export async function getNietzscheQuote(): Promise<Quote> {
  return getWikiQuote([NIETZSCHE_PAGE]);
}

export async function getRandomQuote(): Promise<Quote> {
  const roll = Math.random();
  const primary =
    roll < 0.38
      ? getBibleQuote
      : roll < 0.68
        ? getStoicQuote
        : roll < 0.84
          ? getNietzscheQuote
          : getDummyQuote;

  try {
    return await primary();
  } catch {
    // Fall through to the most reliable sources.
  }

  try {
    return await getBibleQuote();
  } catch {
    return getDummyQuote();
  }
}

export async function searchQuotes(keyword: string): Promise<Quote> {
  const term = keyword.trim();
  if (!term) throw new Error('Digite um tema para buscar.');

  const ptTerms = termsFromKeyword(term);
  if (!ptTerms.length) {
    throw new Error('Digite um tema com pelo menos 2 letras.');
  }

  const englishKeyword = await translateText(term, 'pt-BR', 'en').catch(
    () => term,
  );
  const enTerms = termsFromKeyword(`${englishKeyword} ${term}`);

  const wikiCandidates: Quote[] = [];
  for (const page of [...STOIC_PAGES, NIETZSCHE_PAGE]) {
    try {
      const records = await getWikiQuotes(page);
      for (const record of records) {
        if (quoteMatches(record.text, ptTerms)) {
          wikiCandidates.push(wikiRecordToQuote(record, page));
        }
      }
    } catch {
      // A page can fail without taking down the whole search.
    }
  }

  if (wikiCandidates.length) {
    return { ...pick(wikiCandidates), theme: term };
  }

  if (enTerms.length) {
    try {
      const allQuotes = await getDummyQuotes();
      const matches = allQuotes.filter((quote) =>
        quoteMatches(quote.quote, enTerms),
      );

      if (matches.length) {
        const selected = pick(matches);
        const translated = await translateQuote({
          text: selected.quote.trim(),
          author: selected.author?.trim() || 'Autor desconhecido',
          source: 'DummyJSON',
          language: 'en',
          origin: 'DummyJSON',
        });
        return { ...translated, theme: term };
      }
    } catch {
      // Fall through to the friendly no-results message.
    }
  }

  throw new Error(
    `Nenhuma citação encontrada para "${term}". Tente outra palavra.`,
  );
}
