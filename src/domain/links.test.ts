import { describe, expect, it } from 'vitest';
import {
  MAX_LINKS_PER_TASK,
  createLinkDraft,
  linksToDrafts,
  normalizeLinkUrl,
  parseLinkDrafts,
  sanitizeLinks,
} from './links';

describe('normalizeLinkUrl', () => {
  it('accepts http and https and trims whitespace', () => {
    expect(normalizeLinkUrl(' https://roadmap.sh/frontend ')).toBe(
      'https://roadmap.sh/frontend',
    );
    expect(normalizeLinkUrl('http://example.com')).toBe(
      'http://example.com/',
    );
  });

  it('completes scheme-less addresses with https', () => {
    expect(normalizeLinkUrl('roadmap.sh/frontend')).toBe(
      'https://roadmap.sh/frontend',
    );
    expect(normalizeLinkUrl('//example.com/a')).toBe(
      'https://example.com/a',
    );
  });

  it.each([
    'javascript:alert(1)',
    'JavaScript:alert(1)',
    'data:text/html,<h1>x</h1>',
    'file:///C:/livro.pdf',
    'mailto:alguem@example.com',
    'ftp://example.com/arquivo',
    '',
    '   ',
    'https://',
    'http://',
    'https://exa mple.com',
  ])('rejects unsafe or invalid address %j', (value) => {
    expect(normalizeLinkUrl(value)).toBeNull();
  });

  it('rejects addresses over the size limit', () => {
    expect(
      normalizeLinkUrl(`https://example.com/${'a'.repeat(2100)}`),
    ).toBeNull();
  });
});

describe('parseLinkDrafts', () => {
  it('ignores empty rows and derives the label from the host', () => {
    const result = parseLinkDrafts([
      { id: 'blank', label: '   ', url: '  ' },
      { id: 'l1', label: '', url: 'www.sqlbolt.com' },
    ]);

    expect(result.errors).toEqual([]);
    expect(result.links).toEqual([
      {
        id: 'l1',
        label: 'sqlbolt.com',
        url: 'https://www.sqlbolt.com/',
      },
    ]);
  });

  it('keeps provided labels and reports invalid links', () => {
    const result = parseLinkDrafts([
      { id: 'ok', label: '  SQLBolt  ', url: 'https://sqlbolt.com' },
      { id: 'bad', label: 'Perigoso', url: 'javascript:alert(1)' },
      { id: 'empty', label: 'Sem URL', url: '' },
    ]);

    expect(result.links).toEqual([
      { id: 'ok', label: 'SQLBolt', url: 'https://sqlbolt.com/' },
    ]);
    expect(result.errors).toHaveLength(2);
    expect(result.errors[0]).toContain('http:// ou https://');
    expect(result.errors[1]).toContain('informe a URL');
  });

  it('rejects duplicated addresses and oversized labels', () => {
    const duplicated = parseLinkDrafts([
      { id: 'a', label: 'A', url: 'example.com' },
      { id: 'b', label: 'B', url: 'https://example.com/' },
    ]);
    expect(duplicated.links).toHaveLength(1);
    expect(duplicated.errors[0]).toContain('já foi adicionado');

    const longLabel = parseLinkDrafts([
      { id: 'c', label: 'x'.repeat(81), url: 'example.com' },
    ]);
    expect(longLabel.links).toHaveLength(0);
    expect(longLabel.errors[0]).toContain('80');
  });
});

describe('sanitizeLinks', () => {
  it('drops invalid entries and fills missing ids and labels', () => {
    const links = sanitizeLinks([
      { label: 'Malicioso', url: 'javascript:alert(1)' },
      { url: 'docs.spring.io/spring-security' },
      null,
      'texto',
    ]);

    expect(links).toHaveLength(1);
    expect(links[0].id).toBeTruthy();
    expect(links[0].label).toBe('docs.spring.io');
    expect(links[0].url).toBe('https://docs.spring.io/spring-security');
  });

  it('ignores non-array input', () => {
    expect(sanitizeLinks(undefined)).toEqual([]);
    expect(sanitizeLinks('https://example.com')).toEqual([]);
  });

  it('caps the amount of links', () => {
    const raw = Array.from({ length: MAX_LINKS_PER_TASK + 3 }, (_, index) => ({
      label: `Link ${index}`,
      url: `https://example.com/${index}`,
    }));

    expect(sanitizeLinks(raw)).toHaveLength(MAX_LINKS_PER_TASK);
  });
});

describe('draft helpers', () => {
  it('converts stored links into editable drafts', () => {
    const drafts = linksToDrafts([
      { id: 'l1', label: 'SQL', url: 'https://sqlbolt.com/' },
    ]);
    expect(drafts).toEqual([
      { id: 'l1', label: 'SQL', url: 'https://sqlbolt.com/' },
    ]);
    expect(createLinkDraft().id).toBeTruthy();
  });
});
