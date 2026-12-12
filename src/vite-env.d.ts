/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  /** "true" para mostrar o botão de login com Google (provider habilitado no Supabase). */
  readonly VITE_SUPABASE_GOOGLE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
