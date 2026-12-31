import { formatRinggit } from "@/lib/utils";
import { useDeliveryStore } from "@/store/delivery";
/** Wang kertas yang dihulur pelanggan COD: warna dan nilai mengikut jumlah, tanpa meniru reka bentuk wang sebenar. */
import {
  BoxGeometry,
  CanvasTexture,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  SRGBColorSpace,
} from "three";
import { SISI_QR, corakQr } from "./bayar";
import { codNote } from "./cod";
import { visitCod, visitPackets } from "./visit";

export const NAMA_WANG = "wang-cod";
const WARNA: Record<number, [string, string]> = {
  1: ["#8fb4dc", "#1f3f74"],
  5: ["#8cc09a", "#1d5a35"],
  10: ["#dd8f8a", "#7d1f22"],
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

/** Baki sebenar: wang kertas dari yang terbesar, kemudian syiling dalam sen. */
export function pecahBaki(jumlah: number): { kertas: number[]; syiling: number[] } {
  let sen = Math.round(jumlah * 100);
  const ambil = (nilai: readonly number[]) =>
    nilai.flatMap((n) => {
      const bil = Math.floor(sen / n);
      sen -= bil * n;
      return Array<number>(bil).fill(n);
    });
  return { kertas: ambil([2000, 1000, 500, 100]).map((n) => n / 100), syiling: ambil([50, 20, 10, 5]) };
}

const duitSyiling = new CylinderGeometry(0.0113, 0.0113, 0.0018, 20);
const emas = new MeshStandardMaterial({ color: "#c9a04a", roughness: 0.35, metalness: 0.75 });

export const buatBaki = () => new Group();
export function isiBaki(g: Group, jumlah: number): void {
  if (g.userData.jumlah === jumlah) return;
  g.userData.jumlah = jumlah;
  g.clear();
  const { kertas, syiling } = pecahBaki(jumlah);
  kertas.forEach((nilai, i, semua) => {
    const keping = new Mesh(geometri, lukis(nilai));
    // Setiap keping turun sedikit ke arah kurier supaya nilai di tepi atasnya kelihatan.
    keping.position.set(0, i * 0.0016, (i - (semua.length - 1) / 2) * Math.min(0.026, 0.09 / semua.length));
    keping.rotation.y = (i - (semua.length - 1) / 2) * 0.05;
    g.add(keping);
  });
  syiling.forEach((_, i) => {
    const duit = new Mesh(duitSyiling, emas);
    duit.position.set(0.012 + i * 0.017, kertas.length * 0.0016 + 0.001 + i * 0.001, 0.008 - i * 0.006);
    g.add(duit);
  });
}

const badanTelefon = new BoxGeometry(0.076, 0.0085, 0.156);
const skrinTelefon = new PlaneGeometry(0.069, 0.147).rotateX(-Math.PI / 2).translate(0, 0.0046, 0);
const hitam = new MeshStandardMaterial({ color: "#15171a", roughness: 0.3 });

/** Telefon rebah dengan skrin ke atas: kod QR kurier, atau kamera bank pelanggan. */
export function buatTelefonBayar() {
  const akar = new Group();
  const kanvas = document.createElement("canvas");
  kanvas.width = 256;
  kanvas.height = 546;
  const c = kanvas.getContext("2d");
  const peta = new CanvasTexture(kanvas);
  peta.colorSpace = SRGBColorSpace;
  peta.anisotropy = 4;
  const skrin = new MeshStandardMaterial({
    color: "#000",
    emissive: "#fff",
    emissiveMap: peta,
    emissiveIntensity: 0.9,
    roughness: 0.4,
  });
  akar.add(new Mesh(badanTelefon, hitam), new Mesh(skrinTelefon, skrin));
  let tadi = "";
  return {
    akar,
    lukis(jenis: "qr" | "siap" | "imbas", jumlah: number) {
      const kunci = `${jenis}${jumlah}`;
      if (!c || kunci === tadi) return;
      tadi = kunci;
      const siap = jenis === "siap";
      c.fillStyle = siap ? "#0f7a4c" : jenis === "imbas" ? "#20262b" : "#ffc21a";
      c.fillRect(0, 0, 256, 546);
      c.textAlign = "center";
      c.textBaseline = "middle";
      if (siap) {
        c.strokeStyle = "#fff";
        c.lineWidth = 22;
        c.lineCap = "round";
        c.lineJoin = "round";
        c.beginPath();
        c.moveTo(72, 220);
        c.lineTo(112, 262);
        c.lineTo(188, 172);
        c.stroke();
        c.fillStyle = "#fff";
        c.font = "700 46px 'Barlow Condensed', sans-serif";
        c.fillText("Diterima", 128, 345);
        c.fillText(formatRinggit(jumlah), 128, 400);
      } else {
        c.fillStyle = "#fff";
        c.fillRect(16, 130, 224, 224);
        c.fillStyle = "#151515";
        const kotak = 208 / SISI_QR;
        corakQr("MISI KURIR").forEach((gelap, i) => {
          if (gelap)
            c.fillRect(24 + (i % SISI_QR) * kotak, 138 + Math.floor(i / SISI_QR) * kotak, kotak + 0.5, kotak + 0.5);
        });
        c.fillStyle = jenis === "imbas" ? "#fff" : "#151515";
        c.font = "700 50px 'Barlow Condensed', sans-serif";
        c.fillText(formatRinggit(jumlah), 128, 420);
      }
      peta.needsUpdate = true;
    },
    buang() {
      peta.dispose();
      skrin.dispose();
    },
  };
}
