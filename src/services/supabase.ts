import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

/** A chave anon é pública por design; o acesso real é limitado por RLS. */
export const isSupabaseConfigured = Boolean(url && anonKey);

export const googleLoginEnabled =
  isSupabaseConfigured && import.meta.env.VITE_SUPABASE_GOOGLE === 'true';

function createSupabaseClient(): SupabaseClient | null {
  if (!url || !anonKey) return null;

  try {
    return createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  } catch {
    return null;
  }
}

export const supabase = createSupabaseClient();

export function authRedirectUrl(): string {
  if (typeof window === 'undefined') return '/';
  return `${window.location.origin}${window.location.pathname}`;
}
