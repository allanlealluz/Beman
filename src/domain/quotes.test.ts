import { describe, expect, it } from 'vitest';
import {
  cleanWikiText,
  normalize,
  parseWikiquotePage,
  quoteMatches,
  stripAboutSections,
  termsFromKeyword,
} from './quotes';

const LONG_QUOTE =
  'O tempo é o recurso mais valioso que temos, e ninguém pode comprá-lo de volta.';

describe('normalize', () => {
  it('removes accents and lowercases', () => {
    expect(normalize('Coragem é Ação')).toBe('coragem e acao');
  });
});

describe('termsFromKeyword', () => {
  it('removes stopwords and duplicates', () => {
    expect(termsFromKeyword('a coragem e o tempo, coragem')).toEqual([
      'coragem',
      'tempo',
    ]);
  });

  it('drops one-letter terms', () => {
    expect(termsFromKeyword('a e o')).toEqual([]);
  });
});

describe('quoteMatches', () => {
  it('matches accents and word prefixes', () => {
    expect(quoteMatches('A verdadeira coragem vence o medo.', ['coragem'])).toBe(
      true,
    );
    expect(quoteMatches('Um homem corajoso enfrenta o dia.', ['coragem'])).toBe(
      true,
    );
    expect(quoteMatches('A vida segue.', ['tempo'])).toBe(false);
  });

  it('requires at least one term', () => {
    expect(quoteMatches('Qualquer texto', [])).toBe(false);
  });
});

describe('cleanWikiText', () => {
  it('strips refs, tags, nested templates and links', () => {
    const input =
      '<ref>nota</ref>[[Tempo|O tempo]] é {{carece de fontes|data=2020}} <b>curto</b> e [https://example.com precioso].';

    expect(cleanWikiText(input)).toBe('O tempo é curto e precioso.');
  });

  it('removes bold/italic markers and surrounding quotes', () => {
    expect(cleanWikiText("''“A vida é bela.”''")).toBe('A vida é bela.');
  });

  it('normalizes whitespace', () => {
    expect(cleanWikiText('  um   texto \n com\tespaços  ')).toBe(
      'um texto com espaços',
    );
  });
});

describe('stripAboutSections', () => {
  it('cuts sections about the author', () => {
    const wikitext = [
      '== Citações ==',
      LONG_QUOTE,
      '== Sobre ==',
      'Frase sobre o autor que não deve entrar.',
    ].join('\n');

    const result = stripAboutSections(wikitext);

    expect(result).toContain(LONG_QUOTE);
    expect(result).not.toContain('Frase sobre o autor');
  });
});

describe('parseWikiquotePage', () => {
  it('parses {{Citação temática}} templates and bullet quotes', () => {
    const wikitext = [
      '{{Citação temática',
      '|título = Tempo',
      `|citação = ${LONG_QUOTE} {{carece de fontes}}`,
      '|autor = [[Sêneca]]',
      '|obra = [[Cartas a Lucílio]]',
      '}}',
      '',
      '* A paciência é o melhor remédio para quase todos os males da vida.',
      '* Curta.',
      '',
      '== Sobre ==',
      '* Uma frase sobre o autor que também é longa o suficiente para passar.',
    ].join('\n');

    const records = parseWikiquotePage(wikitext, 'Sêneca');

    expect(records).toHaveLength(2);
    expect(records[0]).toEqual({
      text: LONG_QUOTE,
      author: 'Sêneca',
      work: 'Cartas a Lucílio',
    });
    expect(records[1].text).toContain('A paciência é o melhor remédio');
    expect(records[1].author).toBe('Sêneca');
  });

  it('accepts a same-line first parameter', () => {
    const wikitext = `{{Citação temática|autor=Marco Aurélio|citação=${LONG_QUOTE}}}`;

    const records = parseWikiquotePage(wikitext, 'Marco Aurélio');

    expect(records[0].text).toBe(LONG_QUOTE);
    expect(records[0].author).toBe('Marco Aurélio');
    expect(records[0].work).toBe('');
  });

  it('deduplicates repeated quotes', () => {
    const wikitext = [
      `{{Citação temática|citação=${LONG_QUOTE}|autor=Sêneca}}`,
      `* ${LONG_QUOTE}`,
    ].join('\n');

    expect(parseWikiquotePage(wikitext, 'Sêneca')).toHaveLength(1);
  });

  it('falls back to the page title when the author is missing', () => {
    const wikitext = `{{Citação temática|citação=${LONG_QUOTE}}}`;

    expect(parseWikiquotePage(wikitext, 'Epicteto')[0].author).toBe('Epicteto');
  });
});
