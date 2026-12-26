import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig({
  worker: defineWorker({
    name: "mcp-lock",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-12-26",
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    observability: {
      enabled: true,
      logs: { enabled: true },
      traces: { enabled: true, headSamplingRate: 0.05 },
    },
    workersDev: true,
    previewUrls: true,
    // Once mcplock.in is registered and its DNS zone is active on Cloudflare, uncomment:
    // domains: ["mcplock.in"],
    env: {
      ASSETS: bindings.assets(),
      DB: bindings.d1({
        id: "30a102af-1b5f-48cf-b971-a0bee9372aee",
        name: "mcp-lock-db",
      }),
    },
  }),
});
