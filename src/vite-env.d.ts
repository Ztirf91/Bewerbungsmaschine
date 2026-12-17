/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string
  readonly VITE_SUPABASE_ANON_KEY: string
  /** Supabase Edge Functions, z. B. https://<projekt>.supabase.co/functions/v1 */
  readonly VITE_KI_BASE_URL?: string
  /** Veraltet: Fallback, falls VITE_KI_BASE_URL fehlt. */
  readonly VITE_N8N_BASE_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
