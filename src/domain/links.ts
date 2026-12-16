import { createId } from '../lib/id';
import type { ResourceLink } from './types';

export const MAX_LINKS_PER_TASK = 12;
export const MAX_LINK_LABEL_LENGTH = 80;
export const MAX_LINK_URL_LENGTH = 2048;

/** Linha em edição no formulário; vazia até o usuário salvar. */
export interface LinkDraft {
  id: string;
  label: string;
  url: string;
}

export function createLinkDraft(link?: Partial<ResourceLink>): LinkDraft {
  return {
    id: link?.id || createId(),
    label: link?.label ?? '',
    url: link?.url ?? '',
  };
}

export function linksToDrafts(links?: ResourceLink[]): LinkDraft[] {
  return (links ?? []).map((link) => createLinkDraft(link));
}

export function linkHost(url: string): string {
  try {
    return new URL(url).host.replace(/^www\./, '');
  } catch {
    return url;
  }
}

/**
 * Aceita somente http(s). Endereços sem esquema recebem https://;
 * qualquer outro esquema (javascript:, data:, file:, mailto:...) é rejeitado.
 */
export function normalizeLinkUrl(raw: string): string | null {
  const value = raw.trim();
  if (!value || value.length > MAX_LINK_URL_LENGTH) return null;

  const hasHttpScheme = /^https?:\/\//i.test(value);
  const hasOtherScheme = /^[a-z][a-z0-9+.-]*:/i.test(value);

  let candidate = value;
  if (!hasHttpScheme) {
    if (hasOtherScheme) return null;
    candidate = `https://${value.replace(/^\/+/, '')}`;
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    if (!parsed.hostname) return null;
    if (parsed.href.length > MAX_LINK_URL_LENGTH) return null;
    return parsed.href;
  } catch {
    return null;
  }
}

/**
 * Normaliza links vindos do editor. Linhas totalmente vazias são ignoradas;
 * problemas de preenchimento viram mensagens em português.
 */
export function parseLinkDrafts(drafts: LinkDraft[]): {
  links: ResourceLink[];
  errors: string[];
} {
  const links: ResourceLink[] = [];
  const errors: string[] = [];
  const seen = new Set<string>();

  drafts.forEach((draft, index) => {
    const label = draft.label.trim();
    const rawUrl = draft.url.trim();
    if (!label && !rawUrl) return;

    const position = index + 1;

    if (!rawUrl) {
      errors.push(`Link ${position}: informe a URL.`);
      return;
    }

    const url = normalizeLinkUrl(rawUrl);
    if (!url) {
      errors.push(
        `Link ${position}: use um endereço http:// ou https:// válido.`,
      );
      return;
    }

    if (label.length > MAX_LINK_LABEL_LENGTH) {
      errors.push(
        `Link ${position}: o nome deve ter até ${MAX_LINK_LABEL_LENGTH} caracteres.`,
      );
      return;
    }

    if (seen.has(url)) {
      errors.push(`Link ${position}: este endereço já foi adicionado.`);
      return;
    }

    if (links.length >= MAX_LINKS_PER_TASK) {
      errors.push(`Use no máximo ${MAX_LINKS_PER_TASK} links por tarefa.`);
      return;
    }

    seen.add(url);
    links.push({
      id: draft.id || createId(),
      label: label || linkHost(url),
      url,
    });
  });

  return { links, errors };
}

/**
 * Filtro defensivo para dados persistidos/importados: descarta entradas
 * inválidas, limita tamanho e quantidade e garante id em cada link.
 */
export function sanitizeLinks(raw: unknown): ResourceLink[] {
  if (!Array.isArray(raw)) return [];

  const links: ResourceLink[] = [];
  const seen = new Set<string>();

  for (const entry of raw) {
    if (links.length >= MAX_LINKS_PER_TASK) break;
    if (typeof entry !== 'object' || entry === null) continue;

    const candidate = entry as Partial<ResourceLink>;
    if (typeof candidate.url !== 'string') continue;

    const url = normalizeLinkUrl(candidate.url);
    if (!url || seen.has(url)) continue;

    const rawLabel =
      typeof candidate.label === 'string' ? candidate.label.trim() : '';
    const label = rawLabel
      ? rawLabel.slice(0, MAX_LINK_LABEL_LENGTH)
      : linkHost(url);

    seen.add(url);
    links.push({
      id:
        typeof candidate.id === 'string' && candidate.id.trim()
          ? candidate.id
          : createId(),
      label,
      url,
    });
  }

  return links;
}
