import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

// In dev and preview the browser reaches the REST API through /lcd/*, which is
// forwarded to QORE_REST_PROXY_TARGET (default: the public qorechain-diana
// testnet, so a fresh clone works without a .env). Production builds call the
// public API directly; see src/lib/config.ts.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ".", "");
  const target = env.QORE_REST_PROXY_TARGET || "https://api-testnet.qore.host";
  const proxy = {
    "/lcd": { target, changeOrigin: true, rewrite: (p: string) => p.replace(/^\/lcd/, "") },
  };
  return {
    plugins: [react()],
    server: { port: 5173, proxy },
    preview: { proxy },
  };
});
