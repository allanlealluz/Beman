import { RefreshCw, Quote as QuoteIcon, Sparkles } from 'lucide-react';
import { useQuoteStore } from '../store/useQuoteStore';

interface QuoteCardProps {
  variant?: 'compact' | 'full';
  showControls?: boolean;
}

export function QuoteCard({
  variant = 'compact',
  showControls = true,
}: QuoteCardProps) {
  const quote = useQuoteStore((state) => state.quote);
  const status = useQuoteStore((state) => state.status);
  const error = useQuoteStore((state) => state.error);
  const lastFetchedAt = useQuoteStore((state) => state.lastFetchedAt);
  const loadQuote = useQuoteStore((state) => state.loadQuote);

  const loading = status === 'loading' || (status === 'idle' && !quote);
  const updatedLabel = lastFetchedAt
    ? new Date(lastFetchedAt).toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  return (
    <section className={`quote-card quote-card-${variant}`} aria-busy={loading}>
      <div className="quote-head">
        <span className="quote-eyebrow">
          <QuoteIcon size={14} aria-hidden /> Citação
        </span>
        {showControls ? (
          <button
            type="button"
            className="icon-button"
            onClick={() => void loadQuote({ force: true })}
            disabled={loading}
            aria-label="Buscar outra citação"
            title="Buscar outra citação"
          >
            <RefreshCw size={16} className={loading ? 'spin' : ''} aria-hidden />
          </button>
        ) : null}
      </div>

      {!quote && loading ? (
        <div className="quote-skeleton" aria-label="Carregando citação">
          <span />
          <span />
          <span />
        </div>
      ) : null}

      {!quote && !loading && status === 'error' ? (
        <div className="quote-unavailable">
          <p>{error ?? 'As APIs de citação não responderam.'}</p>
          <button
            type="button"
            className="button button-ghost button-sm"
            onClick={() => void loadQuote({ force: true })}
          >
            Tentar de novo
          </button>
        </div>
      ) : null}

      {quote ? (
        <blockquote className="quote-body">
          <p className="quote-text">{quote.text}</p>
          <footer className="quote-meta">
            <cite className="quote-author">{quote.author}</cite>
            <span className="quote-source">
              {quote.source}
              {quote.theme ? ` · tema: ${quote.theme}` : ''}
            </span>
          </footer>
        </blockquote>
      ) : null}

      <div className="quote-foot">
        <span className="quote-api">
          <Sparkles size={13} aria-hidden />
          {loading
            ? 'Buscando na API…'
            : quote?.translated
              ? 'Traduzida via MyMemory'
              : 'Conteúdo vindo de APIs públicas'}
        </span>
        {updatedLabel ? (
          <span className="quote-updated">Atualizada às {updatedLabel}</span>
        ) : null}
      </div>

      {status === 'error' && quote ? (
        <p className="quote-inline-error">
          {error ?? 'Falha ao atualizar.'} Exibindo a última citação carregada.
        </p>
      ) : null}
    </section>
  );
}
