/// <reference types="vite/client" />

interface Window {
  /** Google's tag (public/google-tag.js); absent in local builds and when a reader blocks it. */
  gtag?: (command: "event", name: string, params?: Record<string, string>) => void;
}
