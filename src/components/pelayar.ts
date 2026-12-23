/** Langkah menghidupkan kad grafik bagi setiap pelayar. Label tetapan kekal dalam bahasa Inggeris seperti pada skrin. */
export type Pelayar = "chrome" | "edge" | "brave" | "opera" | "firefox" | "safari";

const TETAPAN = "Use graphics acceleration when available";

export const PANDUAN: Record<Pelayar, { nama: string; alamat?: string; langkah: string[] }> = {
  chrome: {
    nama: "Google Chrome",
    alamat: "chrome://settings/system",
    langkah: [`Hidupkan "${TETAPAN}".`, 'Tekan "Relaunch".'],
  },
  edge: {
    nama: "Microsoft Edge",
    alamat: "edge://settings/system",
    langkah: [`Hidupkan "${TETAPAN}".`, 'Tekan "Restart".'],
  },
  brave: {
    nama: "Brave",
    alamat: "brave://settings/system",
    langkah: [`Hidupkan "${TETAPAN}".`, 'Tekan "Relaunch".'],
  },
  opera: {
    nama: "Opera",
    alamat: "opera://settings/system",
    langkah: ['Hidupkan "Use hardware acceleration when available".', "Tutup dan buka semula Opera."],
  },
  firefox: {
    nama: "Firefox",
    alamat: "about:preferences",
    langkah: [
      'Pada bahagian "Performance", matikan "Use recommended performance settings".',
      'Hidupkan "Use hardware acceleration when available".',
      "Tutup dan buka semula Firefox.",
    ],
  },
  safari: {
    nama: "Safari",
    langkah: ["Safari sentiasa memakai kad grafik.", "Kemas kini macOS, kemudian buka semula Safari."],
  },
};

/** Brave menyamar sebagai Chrome; hanya `navigator.brave` membezakannya. */
export function kenalPelayar(ua: string, brave = false): Pelayar {
  if (brave) return "brave";
  if (/Edg\//.test(ua)) return "edge";
  if (/OPR\//.test(ua)) return "opera";
  if (/Firefox\//.test(ua)) return "firefox";
  if (/Chrome\//.test(ua)) return "chrome";
  return /Safari\//.test(ua) ? "safari" : "chrome";
}
