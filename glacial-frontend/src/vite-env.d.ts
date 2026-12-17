/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** URL base del microservicio-auth. Vacío = mismo origen (proxy de Vite). */
  readonly VITE_AUTH_API_URL?: string;
  /** URL base del microservicio-inventory-kardex. Vacío = mismo origen. */
  readonly VITE_INVENTORY_API_URL?: string;
  /** URL base del microservicio-commercial. Vacío = mismo origen. */
  readonly VITE_COMMERCIAL_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare module '*.vue' {
  import type { DefineComponent } from 'vue';
  const component: DefineComponent<Record<string, unknown>, Record<string, unknown>, unknown>;
  export default component;
}
