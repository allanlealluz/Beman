import { useMemo } from 'react';
import { ExternalLink } from 'lucide-react';
import { sanitizeLinks } from '../domain/links';
import type { ResourceLink } from '../domain/types';

interface ResourceLinksProps {
  links?: ResourceLink[];
  label?: string;
  className?: string;
}

/**
 * Lista de recursos da tarefa. Revalida as URLs na renderização para que
 * nenhum link inválido (ex.: javascript:) seja transformado em âncora.
 */
export function ResourceLinks({
  links,
  label = 'Links e recursos',
  className = '',
}: ResourceLinksProps) {
  const safeLinks = useMemo(() => sanitizeLinks(links ?? []), [links]);

  if (safeLinks.length === 0) return null;

  return (
    <div
      className={`resource-links ${className}`.trim()}
      role="group"
      aria-label={label}
    >
      {safeLinks.map((link) => (
        <a
          key={link.id}
          className="resource-link"
          href={link.url}
          target="_blank"
          rel="noopener noreferrer"
          title={`Abrir ${link.label} em nova aba`}
        >
          <ExternalLink size={13} aria-hidden />
          <span>{link.label}</span>
        </a>
      ))}
    </div>
  );
}
