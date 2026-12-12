import { useEffect, useState } from 'react';
import { BookOpen, ExternalLink, Search, Sparkles } from 'lucide-react';
import { QuoteCard } from '../components/QuoteCard';
import type { QuoteCategory } from '../domain/quotes';
import {
  QUOTE_CATEGORY_LABELS,
  useQuoteStore,
} from '../store/useQuoteStore';

const CATEGORIES: QuoteCategory[] = ['random', 'bible', 'stoic', 'nietzsche'];

const API_SOURCES = [
  {
    name: 'Bible API (BPM)',
    description: 'Versículos em português, dominio público.',
    href: 'https://bible-api.com',
  },
  {
    name: 'Wikiquote em português',
    description: 'Frases de Marco Aurélio, Sêneca, Epicteto e Nietzsche.',
    href: 'https://pt.wikiquote.org',
  },
  {
    name: 'DummyJSON Quotes',
    description: 'Citações em inglês, traduzidas sob demanda.',
    href: 'https://dummyjson.com/docs/quotes',
  },
  {
    name: 'MyMemory',
    description: 'Tradução automática para português.',
    href: 'https://mymemory.translated.net',
  },
];

export function QuotesPage() {
  const quote = useQuoteStore((state) => state.quote);
  const category = useQuoteStore((state) => state.category);
  const status = useQuoteStore((state) => state.status);
  const loadQuote = useQuoteStore((state) => state.loadQuote);
  const runSearch = useQuoteStore((state) => state.runSearch);
  const setCategory = useQuoteStore((state) => state.setCategory);

  const [keyword, setKeyword] = useState('');
  const loading = status === 'loading';

  useEffect(() => {
    void loadQuote();
  }, [loadQuote]);

  const chooseCategory = (next: QuoteCategory) => {
    setCategory(next);
    void loadQuote({ category: next, force: true });
  };

  return (
    <div className="page">
      <header className="page-head">
        <p className="eyebrow">
          <BookOpen size={15} aria-hidden />
          Citações
        </p>
        <h1>Citações</h1>
        <p className="page-subtitle">
          Todo o texto vem de APIs públicas em tempo real. Nada de frases
          embutidas no código.
        </p>
      </header>

      <div className="quote-toolbar">
        <div className="chip-row" role="group" aria-label="Fonte da citação">
          {CATEGORIES.map((item) => (
            <button
              key={item}
              type="button"
              className={`chip ${category === item ? 'is-active' : ''}`}
              aria-pressed={category === item}
              disabled={loading}
              onClick={() => chooseCategory(item)}
            >
              {QUOTE_CATEGORY_LABELS[item]}
            </button>
          ))}
        </div>

        <form
          className="search-form"
          onSubmit={(event) => {
            event.preventDefault();
            void runSearch(keyword);
          }}
        >
          <label className="search-field">
            <Search size={16} aria-hidden />
            <input
              type="search"
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
              placeholder="Buscar por tema: coragem, tempo, amizade…"
              maxLength={40}
              aria-label="Tema da citação"
            />
          </label>
          <button
            type="submit"
            className="button button-primary"
            disabled={loading}
          >
            Buscar
          </button>
        </form>
      </div>

      <QuoteCard variant="full" />

      {quote ? (
        <p className="quote-disclaimer">
          <Sparkles size={14} aria-hidden />
          A tradução automática pode conter imprecisões. Créditos completos nos
          links ao lado.
        </p>
      ) : null}

      <section className="panel source-panel">
        <h2>De onde vêm as citações</h2>
        <p className="panel-sub">
          Fontes públicas, com cache local para reduzir requisições e continuar
          funcionando quando uma delas falha.
        </p>
        <ul className="source-list">
          {API_SOURCES.map((source) => (
            <li key={source.name}>
              <div>
                <strong>{source.name}</strong>
                <span>{source.description}</span>
              </div>
              <a
                href={source.href}
                target="_blank"
                rel="noreferrer"
                className="icon-button"
                aria-label={`Abrir ${source.name}`}
              >
                <ExternalLink size={16} aria-hidden />
              </a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
