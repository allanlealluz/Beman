import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Quote, QuoteCategory } from '../domain/quotes';
import {
  getBibleQuote,
  getNietzscheQuote,
  getRandomQuote,
  getStoicQuote,
  searchQuotes,
} from '../services/quotes';

export type QuoteStatus = 'idle' | 'loading' | 'ready' | 'error';

interface QuoteStore {
  quote: Quote | null;
  category: QuoteCategory;
  status: QuoteStatus;
  error: string | null;
  lastFetchedAt: number | null;
  loadQuote: (options?: { force?: boolean; category?: QuoteCategory }) => Promise<void>;
  runSearch: (keyword: string) => Promise<void>;
  setCategory: (category: QuoteCategory) => void;
  clearError: () => void;
}

const categoryFetchers: Record<QuoteCategory, () => Promise<Quote>> = {
  random: getRandomQuote,
  bible: getBibleQuote,
  stoic: getStoicQuote,
  nietzsche: getNietzscheQuote,
};

export const QUOTE_CATEGORY_LABELS: Record<QuoteCategory, string> = {
  random: 'Aleatória',
  bible: 'Bíblia',
  stoic: 'Estoicos',
  nietzsche: 'Nietzsche',
};

const REFRESH_AFTER_MS = 30 * 60 * 1000;

let inFlight: Promise<void> | null = null;

function messageFrom(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return 'Não foi possível buscar uma citação agora.';
}

export const useQuoteStore = create<QuoteStore>()(
  persist(
    (set, get) => ({
      quote: null,
      category: 'random',
      status: 'idle',
      error: null,
      lastFetchedAt: null,

      loadQuote: (options = {}) => {
        const { force = false, category } = options;
        const current = get();
        const targetCategory = category ?? current.category;

        if (!force && current.quote && current.lastFetchedAt) {
          if (
            current.category === targetCategory &&
            Date.now() - current.lastFetchedAt < REFRESH_AFTER_MS
          ) {
            return Promise.resolve();
          }
        }

        if (inFlight) return inFlight;

        set({
          category: targetCategory,
          status: 'loading',
          error: null,
        });

        inFlight = categoryFetchers[targetCategory]()
          .then((quote) => {
            set({
              quote,
              status: 'ready',
              error: null,
              lastFetchedAt: Date.now(),
            });
          })
          .catch((error: unknown) => {
            set({ status: 'error', error: messageFrom(error) });
          })
          .finally(() => {
            inFlight = null;
          });

        return inFlight;
      },

      runSearch: (keyword) => {
        const term = keyword.trim();
        if (!term) {
          set({ error: 'Digite um tema para buscar.', status: 'error' });
          return Promise.resolve();
        }

        if (inFlight) return inFlight;

        set({ status: 'loading', error: null });

        inFlight = searchQuotes(term)
          .then((quote) => {
            set({
              quote,
              status: 'ready',
              error: null,
              lastFetchedAt: Date.now(),
            });
          })
          .catch((error: unknown) => {
            set({ status: 'error', error: messageFrom(error) });
          })
          .finally(() => {
            inFlight = null;
          });

        return inFlight;
      },

      setCategory: (category) => set({ category }),

      clearError: () => set({ error: null }),
    }),
    {
      name: 'beman.quote.v1',
      version: 1,
      partialize: (state) => ({
        quote: state.quote,
        category: state.category,
        lastFetchedAt: state.lastFetchedAt,
      }),
    },
  ),
);
