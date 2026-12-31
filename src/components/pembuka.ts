/**
 * Skrin pembuka dalam index.html: kekal sehingga seluruh bandar siap, jadi tiada lagi muat turun selepas menu dibuka.
 * Di portal, pemain baharu pergi jika menunggu lama: menu dibuka dahulu dan bandar disiapkan di belakangnya.
 */
import { sediaGambar } from "@/lib/gambar-sedia";
import { PORTAL } from "@/lib/portal";
import { LANGKAH_CAHAYA, useMuat } from "@/store/muat";
import { VEHICLE_CATALOG } from "@/vehicles/catalog";
import { RUPA_BAHARU, pilihRingan } from "./3d/rupa";

/** Skrin pembuka terpapar sekurang-kurangnya selama ini, supaya ia tidak berkelip apabila semua fail sudah disimpan. */
const LIHAT_MS = 900;
/** Paling lama skrin pembuka menunggu gambar kecil selepas bandar siap. */
const GAMBAR_MS = 8000;
/** Kod dan gambar mengisi bahagian pertama bar (index.html); bandar mengisi bakinya. */
const BAHAGIAN_KOD = 0.15;
/** Tiada kemajuan selama ini bermakna sambungan perlahan atau terputus. */
const TERSEKAT_MS = 30_000;

const tunggu = (ms: number) => new Promise<void>((siap) => window.setTimeout(siap, ms));
const elemen = (id: string) => document.getElementById(id);

/** Simpanan sudah dibaca, jadi Teruskan dan Permainan Baru selamat ditekan. */
function menuSedia(): Promise<void> {
  return new Promise((siap) => {
    const semak = ({ menu, siap: bandar }: ReturnType<typeof useMuat.getState>) => {
      if (!menu && !bandar) return;
      henti();
      siap();
    };
    const henti = useMuat.subscribe(semak);
    semak(useMuat.getState());
  });
}

function paparKemajuan(): Promise<void> {
  window.clearInterval((window as { __mulaBar?: number }).__mulaBar);
  return new Promise((siap) => {
    let terakhir = -1;
    let jam = 0;
    let henti = () => {};
    const kemas = ({ siap: tamat, bahagian, langkah }: ReturnType<typeof useMuat.getState>) => {
      const semua = tamat ? 1 : BAHAGIAN_KOD + (1 - BAHAGIAN_KOD) * bahagian;
      const [bar, peratus, teks, lambat] = ["bar", "peratus", "langkah", "lambat"].map((n) => elemen(`mula-${n}`));
      if (bar) bar.style.clipPath = `inset(0 ${100 - 100 * semua}% 0 0)`;
      if (peratus) peratus.textContent = `${Math.round(semua * 100)}%`;
      if (teks) teks.textContent = tamat ? "Bandar siap" : langkah;
      if (semua > terakhir) {
        terakhir = semua;
        if (lambat) lambat.hidden = true;
        window.clearTimeout(jam);
        if (!tamat)
          jam = window.setTimeout(() => {
            if (!lambat) return;
            // Cubaan memuat yang gagal lebih awal mungkin meninggalkan teks "tidak dapat dimuatkan".
            const nota = lambat.querySelector("p");
            const berat = useMuat.getState().langkah === LANGKAH_CAHAYA;
            if (nota)
              nota.textContent = berat
                ? "Grafik realistik terlalu berat untuk peranti ini."
                : "Sambungan internet perlahan. Muat turun masih berjalan.";
            const butang = lambat.querySelector("button");
            if (berat && butang) {
              butang.textContent = "Guna rupa ringan";
              butang.addEventListener("click", pilihRingan, { capture: true });
            }
            lambat.hidden = false;
          }, TERSEKAT_MS);
      }
      if (!tamat) return;
      henti();
      siap();
    };
    henti = useMuat.subscribe(kemas);
    kemas(useMuat.getState());
  });
}

/**
 * Fail kecil yang pelayar hanya minta apabila ia pertama kali dilukis: fon panel, wajah Abang Din dan gambar kad kenderaan.
 * Selesai apabila gambarnya sudah dimuat.
 */
function mintaFailKecil(): Promise<unknown> {
  for (const berat of [400, 500, 600, 700]) void document.fonts?.load(`${berat} 1em Barlow`).catch(() => {});
  for (const berat of [500, 600, 700])
    void document.fonts?.load(`${berat} 1em "Barlow Semi Condensed"`).catch(() => {});
  void document.fonts?.load('800 1em "Barlow Condensed"').catch(() => {});
  const kad = VEHICLE_CATALOG.map(({ id }) => `aset/kenderaan/kad/${id}.webp`);
  const watak = RUPA_BAHARU
    ? ["aset/kepala/ikon-baharu.webp", "aset/din.webp"]
    : ["aset/kepala/ikon-asas.webp", "aset/din-ringan.webp"];
  return Promise.all([...watak, ...kad].map(sediaGambar));
}

let ditutup: Promise<void> | undefined;

async function tutup(serta_merta: boolean) {
  const pembuka = elemen("mula");
  const menu = elemen("root");
  if (!pembuka) return;
  if (!serta_merta) {
    // Menu di bawah belum boleh ditekan atau difokus sehingga ia kelihatan.
    menu?.setAttribute("inert", "");
    const gambar = mintaFailKecil();
    const kemajuan = paparKemajuan();
    await Promise.all([PORTAL ? menuSedia() : kemajuan, tunggu(LIHAT_MS)]);
    // Rangkaian yang tersangkut tidak menahan pemain di skrin pembuka.
    await Promise.race([gambar, tunggu(GAMBAR_MS)]);
  }
  menu?.removeAttribute("inert");
  pembuka.removeAttribute("role");
  pembuka.setAttribute("aria-hidden", "true");
  pembuka.dataset.siap = "";
  delete document.documentElement.dataset.buka;
  await tunggu(650);
  pembuka.remove();
}

/** `ralat`: tutup terus supaya mesej ralat di bawahnya kelihatan. */
export function tutupPembuka(ralat = false): Promise<void> {
  if (ralat) return tutup(true);
  ditutup ??= tutup(false);
  return ditutup;
}
