import { defineConfig } from "@playwright/test";
import mainConfig from "./playwright.config";

// Pelayan tiruan dengan rekod pemain (O3) dan bandar awam (O4). Port berasingan daripada ujian tetamu.
const roomUrl = "http://127.0.0.1:8788";
process.env.MKS_KEKAL_URL ??= roomUrl;
// 230 XP ialah Lv.3, dan hadiah dua level itu RM100: baki permulaan tetap RM700.
process.env.BILIK_XP_UJIAN ??= "230";
/** Satu hari pelayan ialah 1000 s. Ujian bermula 08:00 supaya alamat tidak tutup di tengah jalan. */
const JAM_ANJAK = String(1_000_000 - (Date.now() % 1_000_000));
const appUrl = "http://127.0.0.1:5182";

export default defineConfig({
  ...mainConfig,
  projects: mainConfig.projects?.filter(({ name }) => name === "desktop-chrome"),
  testMatch: /(?:online-kekal|kekal-worker)\.spec\.ts$/,
  testIgnore: [],
  use: { ...mainConfig.use, baseURL: appUrl, trace: "retain-on-failure" },
  webServer: [
    {
      name: "Bilik tiruan kekal",
      command: "npx vite-node scripts/bilik-tiruan.ts",
      url: `${roomUrl}/sihat`,
      env: {
        JAM_ANJAK,
        BILIK_KEKAL: "1",
        BILIK_PORT: "8788",
        BILIK_WANG_UJIAN: "100",
        BILIK_XP_UJIAN: process.env.BILIK_XP_UJIAN,
        BILIK_KUNCI_PEMILIK: "kunci-ujian-tempatan",
      },
      timeout: 60_000,
    },
    {
      name: "Vite",
      command: "npx vite --host 127.0.0.1 --port 5182 --strictPort",
      url: appUrl,
      env: {
        VITE_ONLINE_URL: roomUrl,
        VITE_SOKONGAN_URL: "https://contoh.test/sokong",
        VITE_GOOGLE_CLIENT_ID: "ujian.apps.googleusercontent.com",
      },
      timeout: 60_000,
    },
  ],
});
