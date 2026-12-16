import { Link2, Plus, X } from 'lucide-react';
import {
  createLinkDraft,
  MAX_LINKS_PER_TASK,
  MAX_LINK_URL_LENGTH,
  type LinkDraft,
} from '../domain/links';

interface LinkEditorProps {
  links: LinkDraft[];
  onChange: (links: LinkDraft[]) => void;
}

export function LinkEditor({ links, onChange }: LinkEditorProps) {
  const addLink = () => {
    if (links.length >= MAX_LINKS_PER_TASK) return;
    onChange([...links, createLinkDraft()]);
  };

  const updateLink = (id: string, patch: Partial<LinkDraft>) => {
    onChange(
      links.map((link) => (link.id === id ? { ...link, ...patch } : link)),
    );
  };

  const removeLink = (id: string) => {
    onChange(links.filter((link) => link.id !== id));
  };

  return (
    <div className="field field-span link-field">
      <span className="field-label">
        <Link2 size={13} aria-hidden />
        Links e recursos (opcional)
      </span>
      <p className="field-hint">
        Abrem em nova aba sem parar o timer. Aceita apenas http:// ou https://;
        se você colar só o endereço, o app completa com https://.
      </p>

      {links.length > 0 ? (
        <div className="link-editor">
          {links.map((link, index) => (
            <div key={link.id} className="link-editor-row">
              <input
                type="text"
                className="link-editor-label"
                value={link.label}
                aria-label={`Nome do link ${index + 1}`}
                placeholder="Ex.: Roadmap.sh — Frontend"
                maxLength={80}
                autoComplete="off"
                onChange={(event) =>
                  updateLink(link.id, { label: event.target.value })
                }
              />
              <input
                type="text"
                className="link-editor-url"
                value={link.url}
                aria-label={`URL do link ${index + 1}`}
                placeholder="https://..."
                inputMode="url"
                maxLength={MAX_LINK_URL_LENGTH}
                autoComplete="off"
                onChange={(event) =>
                  updateLink(link.id, { url: event.target.value })
                }
              />
              <button
                type="button"
                className="icon-button icon-button-danger"
                onClick={() => removeLink(link.id)}
                aria-label={`Remover link ${index + 1}`}
                title="Remover link"
              >
                <X size={15} aria-hidden />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <p className="field-hint">Nenhum link adicionado ainda.</p>
      )}

      <div>
        <button
          type="button"
          className="button button-ghost button-sm"
          onClick={addLink}
          disabled={links.length >= MAX_LINKS_PER_TASK}
        >
          <Plus size={14} aria-hidden />
          Adicionar link
        </button>
      </div>
    </div>
  );
}
