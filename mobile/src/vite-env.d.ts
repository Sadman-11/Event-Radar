/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Address and public key of the website's Supabase project. README.md says where to put them. */
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_KEY?: string;
  /** Address of the website. Only needed to try the app with another one. */
  readonly VITE_SITE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
