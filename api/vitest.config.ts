import { defineConfig } from "vitest/config";

export default defineConfig({
  // Sign-in starts switched off, whatever a developer's own .env says; the tests that need it switch it on themselves.
  test: { environment: "node", env: { VITE_ACCOUNT_API_URL: "" } },
});
