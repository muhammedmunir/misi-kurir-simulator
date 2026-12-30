/** Mod foto: dunia dibekukan untuk pemain, kamera bebas mengelilingi kurier, dan gambar kanvas boleh dikongsi. */
import { worldAudio } from "@/audio/sound";
import { cameraOrbit } from "@/components/3d/camera-orbit";
import { usePandanganPenunggang } from "@/components/3d/player/kamera-penunggang";
import { playerMutable } from "@/components/3d/player/state";
import { alamatLaman } from "@/lib/kad-hasil";
import { isProfileOpen, setProfileOpen } from "@/lib/profile-panel";
import { FOTO_TUTUP, useModFoto } from "@/store/mod-foto";
import type { SudutFoto } from "@/world/sudut-foto";
import { addAfterEffect } from "@react-three/fiber";

/** Sisi panjang gambar: cukup untuk media sosial tanpa fail yang besar. */
const SISI_MAKS = 1920;

let pilihanMata = false;

export function bukaFoto(): void {
  if (isProfileOpen() || useModFoto.getState().aktif) return;
  // Dari mata penunggang kurier sendiri tidak kelihatan. Pilihan pemain dipulangkan apabila mod ini ditutup.
  pilihanMata = usePandanganPenunggang.getState().pilih;
  usePandanganPenunggang.setState({ pilih: false });
  setProfileOpen(true, "foto");
  useModFoto.setState({ ...FOTO_TUTUP, aktif: true });
}

/** Kurier membelakangkan mercu tanda dan menghadap kamera; pemain masih bebas memusing selepas itu. */
export function bingkaiSudut({ x, z, berdiri, bingkai }: SudutFoto): void {
  playerMutable.viewYaw = Math.atan2(x - berdiri.x, z - berdiri.z);
  Object.assign(cameraOrbit, bingkai);
  // Mercu tanda di belakang kurier mesti jelas.
  useModFoto.setState({ hadap: true, kabur: false });
}

export function tutupFoto(): void {
  if (!useModFoto.getState().aktif) return;
  usePandanganPenunggang.setState({ pilih: pilihanMata });
  setProfileOpen(false, "foto");
  useModFoto.setState(FOTO_TUTUP);
}

/** Saiz gambar akhir: nisbah kanvas dikekalkan, sisi panjang dihadkan. */
export function saizFoto(l: number, t: number): { l: number; t: number } {
  const skala = Math.min(1, SISI_MAKS / Math.max(l, t));
  return { l: Math.round(l * skala), t: Math.round(t * skala) };
}

/** Label kecil di sudut: nama permainan dan alamatnya, supaya orang yang melihat gambar tahu di mana bermain. */
function lukisLabel(c: CanvasRenderingContext2D, l: number, t: number) {
  const u = Math.min(l, t) / 100;
  const nama = `800 ${7 * u}px "Barlow Condensed", "Arial Narrow", sans-serif`;
  const alamat = `600 ${2.9 * u}px "Barlow Semi Condensed", Arial, sans-serif`;
  c.textBaseline = "alphabetic";
  c.font = nama;
  const lebarNama = c.measureText("MISI KURIR").width;
  c.font = alamat;
  const teks = alamatLaman();
  const lebar = Math.max(lebarNama, c.measureText(teks).width) + 5 * u;
  const [x, y] = [3 * u, t - 15.5 * u];
  c.fillStyle = "#ffc21a";
  c.fillRect(x, y, lebar, 12.5 * u);
  c.fillStyle = "#151515";
  c.font = nama;
  c.fillText("MISI KURIR", x + 2.5 * u, y + 6.9 * u);
  c.font = alamat;
  c.fillText(teks, x + 2.5 * u, y + 10.6 * u);
}

/** Dipanggil sebaik bingkai dilukis, sementara penimbal kanvas masih ada. */
export function tangkapFoto(): void {
  const kanvas = document.querySelector<HTMLCanvasElement>("canvas[data-engine]");
  if (!kanvas) return;
  const buang = addAfterEffect(() => {
    buang();
    const { l, t } = saizFoto(kanvas.width, kanvas.height);
    const salinan = document.createElement("canvas");
    salinan.width = l;
    salinan.height = t;
    const c = salinan.getContext("2d");
    if (!c) return;
    c.drawImage(kanvas, 0, 0, l, t);
    lukisLabel(c, l, t);
    const bunyi = worldAudio();
    bunyi?.rustle(3200, 0.12, 0.05);
    bunyi?.rustle(1900, 0.14, 0.09);
    salinan.toBlob(
      (b) => {
        if (b && useModFoto.getState().aktif)
          useModFoto.setState({ fail: new File([b], "Misi Kurir.jpg", { type: "image/jpeg" }) });
      },
      "image/jpeg",
      0.92,
    );
  });
}
