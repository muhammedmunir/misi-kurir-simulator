import { defineConfig } from "@playwright/test";
import mainConfig from "./playwright.config";

const roomUrl = "http://127.0.0.1:8787";
const appUrl = "http://127.0.0.1:5181";

export default defineConfig({
  ...mainConfig,
  projects: mainConfig.projects?.filter(({ name }) => name === "desktop-chrome"),
  testMatch:
    /(?:main-bersama(?:-bandar|-hantar|-sambung)?|geganti-worker|penghantaran-worker|sambung-worker)\.spec\.ts$/,
  testIgnore: [],
  use: { ...mainConfig.use, baseURL: appUrl, trace: "retain-on-failure" },
  webServer: [
    {
      name: "Bilik tiruan",
      command: "npx vite-node scripts/bilik-tiruan.ts",
      url: `${roomUrl}/sihat`,
      timeout: 60_000,
    },
    {
      name: "Vite",
      command: "npx vite --host 127.0.0.1 --port 5181 --strictPort",
      url: appUrl,
      env: { VITE_ONLINE_URL: roomUrl },
      timeout: 60_000,
    },
  ],
});
