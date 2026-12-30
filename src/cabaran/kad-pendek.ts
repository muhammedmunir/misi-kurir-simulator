/** Kad keputusan cabaran pendek, dengan rupa label parsel yang sama seperti kad hasil sehari kerja. */
import { INGGERIS } from "@/lib/bahasa";
import { type Kad, failKad } from "@/lib/kad-hasil";
import { addAfterEffect } from "@react-three/fiber";
import { type IdCabaran, cabaranIni } from "./laluan-pendek";
import { type KeadaanPendek, usePendek } from "./pendek";

export function formatSkor(id: IdCabaran, skor: number): string {
  if (!cabaranIni(id).masa) return skor.toLocaleString(INGGERIS ? "en-MY" : "ms-MY");
  const persepuluh = Math.round(skor / 100);
  const saat = Math.floor(persepuluh / 10);
  return `${Math.floor(saat / 60)}:${String(saat % 60).padStart(2, "0")}.${persepuluh % 10}`;
}

/** Pemandangan pada saat tamat, sebelum permainan sebenar dipulangkan. */
export function rakamPemandangan(kanvas: HTMLCanvasElement): void {
  const { id } = usePendek.getState();
  const buang = addAfterEffect(() => {
    buang();
    if (usePendek.getState().fasa !== "tamat" || usePendek.getState().id !== id) return;
    const salinan = document.createElement("canvas");
    salinan.width = 968;
    salinan.height = 520;
    const nisbah = salinan.width / salinan.height;
    const l = Math.min(kanvas.width, kanvas.height * nisbah);
    const t = l / nisbah;
    salinan
      .getContext("2d")
      ?.drawImage(kanvas, (kanvas.width - l) / 2, (kanvas.height - t) / 2, l, t, 0, 0, salinan.width, salinan.height);
    usePendek.setState({ gambar: salinan.toDataURL("image/jpeg", 0.85) });
  });
}

export function kadPendek({ id, skor, bintang, gambar }: KeadaanPendek, nama: string): Promise<File | null> {
  if (!id || skor === null) return Promise.resolve(null);
  const c = cabaranIni(id);
  const kad: Kad = {
    tajuk: "CABARAN",
    kiri: [c.masa ? "Masa" : "Mata gaya", formatSkor(id, skor)],
    kanan: ["Bintang", `${bintang}/3`],
    nama: c.nama,
    bawah: nama,
    kod: `MKS-${id.toUpperCase()}`,
    foto: gambar,
    fail: `cabaran-${id}.jpg`,
  };
  return failKad(kad);
}
