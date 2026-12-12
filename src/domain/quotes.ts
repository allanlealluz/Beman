export type QuoteCategory = 'random' | 'bible' | 'stoic' | 'nietzsche';

export interface Quote {
  text: string;
  author: string;
  source: string;
  language: 'pt' | 'en';
  origin: 'Bible' | 'Wikiquote' | 'DummyJSON';
  translated?: boolean;
  theme?: string;
}

export interface WikiQuoteRecord {
  text: string;
  author: string;
  work: string;
}

const STOPWORDS = new Set([
  'a',
  'o',
  'as',
  'os',
  'um',
  'uma',
  'uns',
  'umas',
  'de',
  'da',
  'do',
  'das',
  'dos',
  'em',
  'no',
  'na',
  'nos',
  'nas',
  'por',
  'para',
  'com',
  'sem',
  'que',
  'se',
  'ao',
  'aos',
  'à',
  'às',
  'e',
  'ou',
  'the',
  'and',
  'for',
  'you',
  'not',
  'are',
  'was',
  'with',
  'this',
  'that',
  'from',
  'about',
  'have',
]);

export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function termsFromKeyword(keyword: string): string[] {
  return [
    ...new Set(
      normalize(keyword)
        .split(/[^a-z0-9]+/)
        .filter((word) => word.length >= 2 && !STOPWORDS.has(word)),
    ),
  ];
}

export function quoteMatches(text: string, terms: string[]): boolean {
  if (!terms.length) return false;
  const words = normalize(text).split(/[^a-z0-9]+/);

  const wordMatches = (word: string, term: string): boolean => {
    if (!word || !term) return false;
    if (term.length <= 2) return word === term;
    if (word.startsWith(term)) return true;
    if (term.length >= 5 && word.length >= 5) {
      return word.slice(0, 4) === term.slice(0, 4);
    }
    return false;
  };

  return terms.some((term) =>
    words.some((word) => wordMatches(word, term)),
  );
}

export function cleanWikiText(input: string): string {
  return input
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/\{\{[^{}]*\}\}/g, '')
    .replace(/\{\{[^{}]*\}\}/g, '')
    .replace(/\[\[(?:[^|\]]*\|)?([^\]]+)\]\]/g, '$1')
    .replace(/\[(https?:\/\/[^\s\]]+)\s+([^\]]+)\]/gi, '$2')
    .replace(/\[(https?:\/\/[^\s\]]+)\]/gi, '')
    .replace(/'{2,}/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&quot;/gi, '"')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .replace(/^["“”«»\s]+|["“”«»\s]+$/g, '')
    .trim();
}

export function stripAboutSections(wikitext: string): string {
  const cut = wikitext.search(
    /^={2,4}\s*(Sobre|Citações sobre|About|Quotes about|Ver também|See also|Ligações externas|Links externos|External links|Referências|References)/im,
  );
  return cut > 0 ? wikitext.slice(0, cut) : wikitext;
}

function extractTemplateBodies(wikitext: string): string[] {
  const bodies: string[] = [];
  const opening = /\{\{\s*Cita[çc][ãa]o tem[áa]tica\b/gi;

  while (opening.exec(wikitext)) {
    let depth = 1;
    let cursor = opening.lastIndex;
    const start = cursor;

    while (cursor < wikitext.length && depth > 0) {
      if (wikitext.startsWith('{{', cursor)) {
        depth += 1;
        cursor += 2;
      } else if (wikitext.startsWith('}}', cursor)) {
        depth -= 1;
        cursor += 2;
      } else {
        cursor += 1;
      }
    }

    if (depth === 0) {
      bodies.push(wikitext.slice(start, cursor - 2));
    }
  }

  return bodies;
}

function splitTemplateParams(body: string): string[] {
  const parts: string[] = [];
  let current = '';
  let braces = 0;
  let brackets = 0;

  for (let index = 0; index < body.length; index += 1) {
    const char = body[index];
    const next = body[index + 1];

    if (char === '{' && next === '{') {
      braces += 1;
      current += '{{';
      index += 1;
      continue;
    }
    if (char === '}' && next === '}') {
      braces = Math.max(0, braces - 1);
      current += '}}';
      index += 1;
      continue;
    }
    if (char === '[' && next === '[') {
      brackets += 1;
      current += '[[';
      index += 1;
      continue;
    }
    if (char === ']' && next === ']') {
      brackets = Math.max(0, brackets - 1);
      current += ']]';
      index += 1;
      continue;
    }
    if (char === '|' && braces === 0 && brackets === 0) {
      parts.push(current);
      current = '';
      continue;
    }
    current += char;
  }

  parts.push(current);
  return parts;
}

function parseTemplateParams(body: string): Record<string, string> {
  const params: Record<string, string> = {};

  for (const line of splitTemplateParams(body)) {
    const equals = line.indexOf('=');
    if (equals <= 0) continue;
    const key = line.slice(0, equals).trim().toLowerCase();
    const value = line.slice(equals + 1).trim();
    if (key) params[key] = value;
  }

  return params;
}

function isUsableQuote(text: string): boolean {
  if (text.length < 25 || text.length > 400) return false;
  if (/https?:|Categoria|Category|Ficheiro:|File:/i.test(text)) return false;
  if (/^#redirect/i.test(text)) return false;
  return true;
}

export function parseWikiquotePage(
  wikitext: string,
  pageTitle: string,
): WikiQuoteRecord[] {
  const source = stripAboutSections(wikitext);
  const records: WikiQuoteRecord[] = [];

  for (const body of extractTemplateBodies(source)) {
    const params = parseTemplateParams(body);
    const text = cleanWikiText(params['citação'] ?? params['citacao'] ?? '');
    if (!isUsableQuote(text)) continue;

    const author = cleanWikiText(params['autor'] ?? '') || pageTitle;
    const work = cleanWikiText(params['obra'] ?? '');
    records.push({ text, author, work });
  }

  const bulletQuotes = source
    .split('\n')
    .filter((line) => /^\*[^*]/.test(line))
    .map((line) => cleanWikiText(line.replace(/^\*\s*/, '')))
    .filter(isUsableQuote)
    .map((text) => ({ text, author: pageTitle, work: '' }));

  const seen = new Set<string>();
  return [...records, ...bulletQuotes].filter((record) => {
    const key = normalize(record.text);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
