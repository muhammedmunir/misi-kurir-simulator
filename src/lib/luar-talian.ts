import { assetUrl } from "@/lib/asset-url";
import { create } from "zustand";
/** Main luar talian dan pemasangan pada skrin utama (Pelan 058). Pekerjanya ialah `public/luar-talian.js`. */
import { PORTAL } from "./portal";

/** Fail yang baru diminta selepas menu dibuka turut dikira sebelum senarai dihantar. */
const TENANG_MS = 5_000;

interface PeristiwaPasang extends Event {
  prompt(): Promise<{ outcome: "accepted" | "dismissed" }>;
}

/** Telefon memasang di latar selepas tawaran diterima; tanpa keadaan ini butang hilang seolah-olah tiada apa yang berlaku. */
type KeadaanPasang = "belum" | "memasang" | "siap" | "gagal";

export const usePasang = create<{ peristiwa: PeristiwaPasang | null; keadaan: KeadaanPasang }>(() => ({
  peristiwa: null,
  keadaan: "belum",
}));

// Pelayar boleh menghantar tawaran ini sebelum permainan siap dimuat.
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  usePasang.setState({ peristiwa: e as PeristiwaPasang, keadaan: "belum" });
});
window.addEventListener("appinstalled", () => usePasang.setState({ peristiwa: null, keadaan: "siap" }));

/** Nama skrip utama membezakan setiap versi yang diterbitkan. */
export function kunciVersi(skrip: Iterable<{ src: string }>): string | null {
  for (const { src } of skrip) {
    const kunci = /assets\/(index-[\w-]+)\.js/.exec(src)?.[1];
    if (kunci) return kunci;
  }
  return null;
}

/** iPhone dan iPad tidak menawarkan butang pasang; pemain melakukannya melalui menu Kongsi. */
export const perluCaraIphone = (ua: string, sentuhan: number, dipasang: boolean): boolean =>
  !dipasang && (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && sentuhan > 1));

/** Cara manual apabila pelayar tidak memberi tawaran atau tawaran itu sudah dipakai. */
export function caraPasang(ua: string, sentuhan: number, dipasang: boolean): string | null {
  if (perluCaraIphone(ua, sentuhan, dipasang)) return 'Dalam Safari, tekan Kongsi, kemudian "Add to Home Screen".';
  if (dipasang || !/Android/.test(ua)) return null;
  return 'Buka laman ini dalam Chrome, tekan menu tiga titik, kemudian "Install app" atau "Add to Home screen".';
}

export const sudahDipasang = (): boolean =>
  window.matchMedia?.("(display-mode: standalone)").matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

export async function pasang(): Promise<void> {
  const { peristiwa } = usePasang.getState();
  // Pelayar membenarkan setiap peristiwa dipakai sekali sahaja.
  if (!peristiwa) return;
  usePasang.setState({ peristiwa: null });
  const hasil = await peristiwa.prompt().catch(() => null);
  // `appinstalled` boleh tiba dahulu.
  if (usePasang.getState().keadaan !== "siap")
    usePasang.setState({ keadaan: hasil?.outcome === "accepted" ? "memasang" : "gagal" });
}

/** Dipanggil sekali semasa mula. `dunia` selesai apabila seluruh bandar sudah dimuat. */
export async function sediakanLuarTalian(dunia: Promise<void>): Promise<void> {
  const kunci = kunciVersi(document.scripts);
  if (PORTAL || !import.meta.env.PROD || !kunci || !("serviceWorker" in navigator)) return;
  // Had asal 250 rekod; fail yang tercicir tidak akan tersedia tanpa internet.
  performance.setResourceTimingBufferSize?.(2_000);
  await dunia;
  try {
    await navigator.serviceWorker.register(assetUrl("luar-talian.js"));
    const { active } = await navigator.serviceWorker.ready;
    await new Promise((siap) => window.setTimeout(siap, TENANG_MS));
    active?.postMessage({
      jenis: "lengkap",
      kunci,
      alamat: performance.getEntriesByType("resource").map((r) => r.name),
    });
  } catch {
    // Mod peribadi atau storan disekat: permainan kekal berfungsi dengan internet.
  }
}
