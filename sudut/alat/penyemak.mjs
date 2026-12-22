// Pelancar pelayar dengan GPU sebenar; digunakan oleh skrip tangkapan.
import { chromium } from "@playwright/test";

const GPU = [
  "--use-angle=d3d11",
  "--enable-gpu",
  "--ignore-gpu-blocklist",
  // GPU=terbina menguji grafik terbina, seperti Chrome biasa pada komputer riba dua GPU.
  ...(process.env.GPU === "terbina" ? [] : ["--force_high_performance_gpu"]),
  "--no-proxy-server",
];

export async function buka(lebar = 1920, tinggi = 1080, video = "") {
  const pelayar = await chromium.launch({ channel: "chromium", args: GPU }).catch(() => chromium.launch({ args: GPU }));
  const saiz = { width: lebar, height: tinggi };
  const konteks = await pelayar.newContext({
    viewport: saiz,
    ...(video && { recordVideo: { dir: video, size: saiz } }),
  });
  const page = await konteks.newPage();
  const log = [];
  const catat = (_jenis, teks) => {
    log.push(teks.slice(0, 400));
  };
  page.on("pageerror", (e) => catat("RALAT", e.message));
  page.on("console", (m) => m.type() === "error" && catat("KONSOL", m.text()));
  return { pelayar, page, log };
}
