import { defineConfig, devices } from "@playwright/test";

// SwiftShader eksplisit menstabilkan WebGL dalam Chromium headless:
// kegagalan garis dasar turun daripada 11 ke 3 (desktop) dan 1 ke 0 (Pixel 7).
const launchOptions = { args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--no-proxy-server"] };

export default defineConfig({
  testDir: "tests",
  testMatch: /e2e[\\/].*\.spec\.ts$/,
  testIgnore:
    /(?:online-kekal|kekal-worker|main-bersama(?:-bandar|-hantar|-sambung|-isyarat|-sembang)?|geganti-worker|penghantaran-worker|sambung-worker)\.spec\.ts$/,
  timeout: 90_000,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  use: {
    baseURL: "http://localhost:5180",
    // Kad tutorial kurier baharu diuji berasingan dalam tests/e2e/tutorial.spec.ts.
    storageState: {
      cookies: [],
      origins: [
        {
          origin: "http://localhost:5180",
          localStorage: [
            {
              name: "mks-tutorial",
              value: JSON.stringify({
                selesai: true,
                kekal: true,
                petua: ["tenaga", "van", "lori", "ekspres", "beli", "naik", "servis", "gudang"],
              }),
            },
          ],
        },
      ],
    },
    trace: "on-first-retry",
  },
  webServer: {
    command: "npx vite --port 5180 --strictPort",
    url: "http://localhost:5180",
    reuseExistingServer: true,
    timeout: 60_000,
  },
  projects: [
    {
      name: "desktop-chrome",
      use: { ...devices["Desktop Chrome"], launchOptions },
    },
    {
      name: "pixel-7",
      // Telefon dimainkan secara melintang; skrin menegak diuji dalam tests/e2e/melintang.spec.ts.
      use: { ...devices["Pixel 7 landscape"], launchOptions },
    },
  ],
});
