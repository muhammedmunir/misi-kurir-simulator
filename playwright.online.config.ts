import { defineConfig } from "@playwright/test";
import mainConfig from "./playwright.config";

const workerUrl = "http://127.0.0.1:8787";
process.env.MKS_KEKAL_URL ??= workerUrl;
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
      command: "npx wrangler dev --config server/wrangler.jsonc --port 8787 --ip 127.0.0.1 --env dev",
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
