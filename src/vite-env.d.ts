/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** `on` or `off`: the default of the `degrees` feature flag (see `logic/features.ts`). */
  readonly VITE_FEATURE_DEGREES?: string;
}
