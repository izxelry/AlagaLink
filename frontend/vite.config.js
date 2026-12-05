import process from "node:process";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

function optimizeInitialLoad(apiBase) {
  return {
    name: "optimize-initial-load",
    transformIndexHtml() {
      const endpoint = JSON.stringify(`${apiBase}/public-settings`).replace(/</g, "\\u003c");
      return [{
        tag: "script",
        children: `window.alagalinkInitialSettings = fetch(${endpoint}, { cache: "no-store", signal: AbortSignal.timeout(5000) }).then(response => response.ok ? response.json() : null).catch(() => null);`,
        injectTo: "head-prepend"
      }];
    },
    generateBundle: {
      order: "post",
      handler(_options, bundle) {
        // Inline only the entry stylesheet. Lazy screens retain their own CSS chunks.
        const html = bundle["index.html"];
        if (!html || html.type !== "asset") return;
        html.source = String(html.source).replace(/<link\b[^>]*rel="stylesheet"[^>]*>/g, (tag) => {
          const href = tag.match(/href="([^"]+)"/)?.[1];
          const asset = href && bundle[href.replace(/^\//, "")];
          if (!asset || asset.type !== "asset" || !href.endsWith(".css")) return tag;
          return `<style>${String(asset.source).replace(/<\/style/gi, "<\\/style")}</style>`;
        });
      }
    }
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  return {
    plugins: [react(), optimizeInitialLoad(env.VITE_API_URL || "/api")],
    server: { proxy: { "/api": "http://localhost:5000" } }
  };
});
