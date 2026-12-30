/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Address of the Event Radar website, for example https://events.example.com. Optional. */
  readonly VITE_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
