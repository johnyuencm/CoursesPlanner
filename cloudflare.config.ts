import { bindings, defineConfig } from "cf/config";

// The Cloudflare Vite plugin, vinext-cloudflare deploy and cf read this file. It replaces wrangler.jsonc.
export default defineConfig({
  worker: {
    name: "coursesplanner",
    compatibilityDate: "2026-11-01",
    compatibilityFlags: ["nodejs_compat"],
    // worker.ts answers an unknown program or course path with the static 404 of lib/not-found.ts; other requests go to vinext.
    entrypoint: "./worker.ts",
    // House rule: one custom domain per app under johnyc.com, no workers.dev URL.
    domains: ["coursesplanner.johnyc.com"],
    workersDev: false,
    previewUrls: false,
    // The assets are the client build of vite.config.ts (.cloudflare/output/v1/workers/default/assets).
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: [
        "/*",
        "!/_next/static/*",
        "!/*/_next/static/*",
        // public/ icons: static assets answer them, the Worker never runs.
        "!/favicon.ico",
        "!/icon.svg",
      ],
    },
    env: {
      ASSETS: bindings.assets(),
    },
  },
});
