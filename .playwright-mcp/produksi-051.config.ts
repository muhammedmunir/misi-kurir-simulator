import { defineConfig } from "@playwright/test";
import main from "../playwright.config";

const app = "http://localhost:5182";
export default defineConfig({
  ...main,
  // Dua konteks SwiftShader serentak memperlahankan langkah simulasi
  // (maksimum 250 ms setiap bingkai) semasa perjalanan ke z=40.
  workers: 1,
  retries: 0,
  testDir: "../tests/e2e",
  testMatch: /produksi\.spec\.ts$/,
  use: { ...main.use, baseURL: app },
  webServer: {
    command: "npm run preview -- --host localhost --port 5182 --strictPort",
    env: { VITE_BASE_PATH: "/misi-kurir-simulator/" },
    cwd: process.cwd(),
    url: `${app}/misi-kurir-simulator/`,
    timeout: 60_000,
  },
});
