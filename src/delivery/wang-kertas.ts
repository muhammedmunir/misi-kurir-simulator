import { useDeliveryStore } from "@/store/delivery";
/** Wang kertas yang dihulur pelanggan COD: warna dan nilai mengikut jumlah, tanpa meniru reka bentuk wang sebenar. */
import { BoxGeometry, CanvasTexture, Group, Mesh, MeshStandardMaterial, SRGBColorSpace } from "three";
import { codNote } from "./cod";
import { visitCod, visitPackets } from "./visit";

export const NAMA_WANG = "wang-cod";
const WARNA: Record<number, [string, string]> = {
  20: ["#e8954a", "#8a3f12"],
  50: ["#5fae9a", "#144d43"],
  100: ["#a98bc9", "#46256b"],
};

/** Jumlah dibayar sebagai kepingan, yang terbesar dahulu. */
export function kepingan(jumlah: number): number[] {
  const hasil: number[] = [];
  let baki = jumlah;
  for (const nilai of [100, 50, 20])
    while (baki >= nilai && hasil.length < 4) {
      hasil.push(nilai);
      baki -= nilai;
    }
  return hasil;
}

/** Satu bahan, satu draw call setiap keping: tepi mengambil warna sudut gambar. */
const geometri = new BoxGeometry(0.155, 0.0012, 0.069);
geometri.clearGroups();
const uv = geometri.attributes.uv;
for (let i = 0; i < uv.count; i++) if (i < 8 || i > 15) uv.setXY(i, 0.005, 0.01);
const bahan = new Map<number, MeshStandardMaterial>();

function lukis(nilai: number): MeshStandardMaterial {
  const ada = bahan.get(nilai);
  if (ada) return ada;
  const [muda, tua] = WARNA[nilai];
  const kanvas = document.createElement("canvas");
  kanvas.width = 512;
  kanvas.height = 228;
  const c = kanvas.getContext("2d");
  if (c) {
    c.fillStyle = muda;
    c.fillRect(0, 0, 512, 228);
    c.strokeStyle = tua;
    c.lineWidth = 2;
    c.globalAlpha = 0.35;
    for (let i = 0; i < 16; i++) {
      c.beginPath();
      c.ellipse(352, 114, 24 + i * 9, 14 + i * 6, i * 0.2, 0, Math.PI * 2);
      c.stroke();
    }
    c.globalAlpha = 1;
    c.lineWidth = 6;
    c.strokeRect(10, 10, 492, 208);
    c.fillStyle = tua;
    c.font = "700 92px 'Barlow Condensed', sans-serif";
    c.textBaseline = "middle";
    c.fillText(`RM${nilai}`, 32, 118);
    c.font = "700 34px 'Barlow Condensed', sans-serif";
    c.textAlign = "right";
    c.fillText(String(nilai), 488, 38);
    c.fillText(String(nilai), 488, 192);
  }
  const peta = new CanvasTexture(kanvas);
  peta.colorSpace = SRGBColorSpace;
  peta.anisotropy = 8;
  const hasil = new MeshStandardMaterial({ map: peta, roughness: 0.85 });
  bahan.set(nilai, hasil);
  return hasil;
}

export function buatWang(): Group {
  const g = new Group();
  g.name = NAMA_WANG;
  return g;
}

/** Berkipas dari pangkal jari. Susun semula hanya apabila jumlahnya berubah. */
export function isiWang(g: Group): void {
  const jumlah = codNote(visitCod(visitPackets(useDeliveryStore.getState().session)));
  if (g.userData.jumlah === jumlah) return;
  g.userData.jumlah = jumlah;
  g.clear();
  kepingan(jumlah).forEach((nilai, i, semua) => {
    const keping = new Mesh(geometri, lukis(nilai));
    keping.position.set(0, i * 0.002, 0);
    keping.rotation.y = (i - (semua.length - 1) / 2) * 0.5;
    keping.castShadow = true;
    g.add(keping);
  });
}
