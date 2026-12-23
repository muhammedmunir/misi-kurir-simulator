import { defineConfig } from "@playwright/test";
import mainConfig from "./playwright.config";

const workerUrl = "http://127.0.0.1:8787";
process.env.MKS_KEKAL_URL ??= workerUrl;
// Satu hari pelayan ialah 1000 s. Ujian bermula 08:00 supaya alamat tidak tutup di tengah jalan.
const anjak = 1_000_000 - (Date.now() % 1_000_000);
const appUrl = "http://127.0.0.1:5181";

export default defineConfig({
  ...mainConfig,
  testMatch: /(?:main-bersama|geganti-worker|penghantaran-worker|sambung-worker|kekal-worker)\.spec\.ts$/,
  testIgnore: [],
  reporter: [["list"], ["html", { open: "never" }]],
  use: { ...mainConfig.use, baseURL: appUrl, trace: "retain-on-failure" },
  webServer: [
    {
      name: "Worker",
      command: `npx wrangler dev --config server/wrangler.jsonc --port 8787 --ip 127.0.0.1 --env dev --var JAM_ANJAK:${anjak}`,
      url: `${workerUrl}/sihat`,
      timeout: 60_000,
    },
    {
      name: "Vite",
      command: "npx vite --host 127.0.0.1 --port 5181 --strictPort",
      url: appUrl,
      env: { VITE_ONLINE_URL: workerUrl },
      timeout: 60_000,
    },
  ],
});
