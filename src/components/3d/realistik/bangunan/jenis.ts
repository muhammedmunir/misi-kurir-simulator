import { rawak } from "../bahan";
import {
  type GayaTingkap,
  PUTIH,
  bumbungLimas,
  bumbungPelana,
  bumbungRata,
  guniBeras,
  jeriji,
  kainSidai,
  kerusi,
  meja,
  paip,
  papanAlat,
  pasu,
  penyaman,
  petiBuah,
  pintu,
  pintuGulung,
  tayar,
  tingkap,
} from "./bahagian";
import { kilang, pagarKilang, pusatIndustri, timbunanKontena } from "./industri";
import {
  alatCuci,
  gantungan,
  kadbod,
  kratMinuman,
  papanDiri,
  pasanganMuka,
  petiMinuman,
  tampalan,
  tongGas,
} from "./kaki-lima";
import { type RupaLot, lotKejiranan } from "./kejiranan";
import { type Bukaan, Pembina, type TempatOrang } from "./pembina";
import { isiButik, isiSalun } from "./ruang-rupa";
import { STESEN } from "./stesen";

export type Saiz = { w: number; h: number; d: number };
export type Guna = "runcit" | "kopi" | "klinik" | "tutup" | "buku" | "gunting" | "bengkel" | "salun" | "butik";
/** Tempat papan nama, dalam ruang setempat bangunan. */
export type Papan = { x: number; y: number; z: number; w: number; h: number };
export type Resipi =
  | { jenis: "teres"; gaya: 0 | 1 | 2 }
  | { jenis: "banglo" }
  /** `lewat`: kopitiam jiran yang kekal buka selepas alamat serahan tutup. */
  | { jenis: "kedai"; guna: readonly Guna[]; tingkat: number; gaya: 0 | 1 | 2; lewat?: true }
  | { jenis: "flat" }
  | { jenis: "pejabat"; gaya: 0 | 1 | 2 | 3 }
  | { jenis: "bengkel" }
  | { jenis: "kilang"; gaya: 0 | 1 | 2 }
  | { jenis: "pusat" }
  | { jenis: "stesen"; bahagian: keyof typeof STESEN }
  | { jenis: "lot"; rupa: RupaLot }
  | { jenis: "pagar" }
  | { jenis: "timbunan" };

const PINTU = { w: 0.95, h: 2.15 };

/** Dinding belakang dan sisi yang biasa: tingkap kecil, paip dan penyaman udara. */
function sisi(
  b: Pembina,
  { w, d }: Saiz,
  z: number,
  aras: readonly number[],
  atas: number,
  benih: number,
  gaya: GayaTingkap,
) {
  const r = rawak(benih);
  const muka = (lebar: number, jarak: number, putar: number, belakang: boolean) => {
    const x = Math.sin(putar) * jarak;
    const zz = Math.cos(putar) * jarak;
    b.dalam(x, 0, belakang ? -d / 2 : (z - d / 2) / 2 + zz, putar, () => {
      const n = Math.max(1, Math.floor(lebar / 3));
      const bukaan: Bukaan[] = [];
      aras.forEach((y, i) => {
        for (let k = 0; k < n; k++) {
          const xx = ((k + 0.5) / n - 0.5) * lebar;
          if (belakang && i === 0 && k === 0) bukaan.push({ x: xx, y: 0.12, ...PINTU });
          else if (belakang || k === i % n || r() > 0.25)
            bukaan.push({ x: xx, y: y + 1, w: belakang ? 1 : 0.8, h: belakang ? 1.15 : 0.9 });
        }
      });
      b.dinding([-lebar / 2, lebar / 2], [0, atas], 0, 0.2, bukaan);
      bukaan.forEach((q, i) => {
        if (q.h > 2) pintu(b, q, 0, "#6d5a48");
        else {
          tingkap(b, q, 0, gaya === "bidai" ? "nako" : gaya, benih + i);
          if (r() > 0.7 && q.y > 3) penyaman(b, q.x + 0.95 > lebar / 2 - 0.5 ? q.x - 0.95 : q.x + 0.95, q.y - 0.1, 0);
        }
      });
      paip(b, lebar / 2 - 0.35, 0, atas);
      // Jalur lantai memecahkan dinding hujung yang tinggi; penyaman aras bawah hanya di sisi.
      for (const y of aras.slice(1)) b.kotak("kemas", [lebar, 0.12, 0.07], [0, y - 0.06, 0.03], PUTIH);
      b.kotak("plaster", [lebar, 0.42, 0.06], [0, 0, 0.02], "aksen");
      if (!belakang) return;
      // Belakang rumah: kanopi pintu, meter, ekzos dapur dan paip buangan.
      const pintuX = (0.5 / n - 0.5) * lebar;
      b.kotak("zink", [1.5, 0.04, 0.85], [pintuX, 2.52, 0.4], "#8b9a99", { putarX: 0.2 });
      const dapur = pintuX + 1.15;
      b.tiang("cat", 0.045, atas - 0.4, [dapur, 0.3, 0.06], "#c4c0b2", 8);
      if (!b.dekat) return;
      for (const s of [-1, 1])
        b.kotak("besi", [0.03, 0.03, 0.8], [pintuX + s * 0.6, 2.36, 0.36], "#5a5f5d", { putarX: -0.35 });
      b.kotak("cat", [0.34, 0.46, 0.13], [pintuX - 0.95, 1.35, 0.06], "#b9bcb6");
      b.kotak("kaca", [0.2, 0.14, 0.01], [pintuX - 0.95, 1.58, 0.13], "#ffffff");
      b.kotak("cat", [0.04, atas - 2, 0.03], [pintuX - 0.95, 1.8, 0.02], "#6a6d68");
      b.kotak("besi", [0.42, 0.42, 0.1], [dapur + 0.5, 2.2, 0.04], "#8f9693");
      for (let i = 0; i < 4; i++)
        b.kotak("besi", [0.36, 0.05, 0.06], [dapur + 0.5, 2.26 + i * 0.09, 0.1], "#6f7673", { putarX: 0.5 });
      for (const y of aras.slice(1)) b.tiang("cat", 0.035, 0.5, [dapur + 0.14, y + 0.2, 0.05], "#c4c0b2", 8);
    });
  };
  muka(w, 0, Math.PI, true);
  const lebarSisi = z + d / 2;
  muka(lebarSisi, w / 2, Math.PI / 2, false);
  muka(lebarSisi, w / 2, -Math.PI / 2, false);
}

function pagarHadapan(b: Pembina, w: number, z: number, laluan: number) {
  for (const s of [-1, 1]) {
    const lebar = w / 2 - laluan;
    const x = s * (laluan + lebar / 2);
    b.kotak("plaster", [lebar, 0.62, 0.14], [x, 0, z], "dinding");
    b.kotak("kemas", [lebar + 0.04, 0.06, 0.2], [x, 0.62, z], PUTIH);
    b.kotak("plaster", [0.28, 1.25, 0.28], [s * laluan, 0, z], "dinding");
    b.kotak("kemas", [0.36, 0.08, 0.36], [s * laluan, 1.25, z], PUTIH);
    if (b.dekat) {
      const n = Math.max(2, Math.round((lebar - 0.2) / 0.13));
      for (let i = 0; i < n; i++)
        b.kotak("besi", [0.02, 0.5, 0.02], [x + ((i + 0.5) / n - 0.5) * (lebar - 0.1), 0.66, z], "aksen");
      b.kotak("besi", [lebar - 0.1, 0.03, 0.03], [x, 1.1, z], "aksen");
    }
  }
  if (b.dekat) {
    b.kotak("cat", [0.28, 0.24, 0.16], [laluan + 0.32, 0.72, z + 0.1], "#8d2f25");
    b.kotak("cat", [0.18, 0.02, 0.02], [laluan + 0.32, 0.87, z + 0.185], "#1c1c1c");
  }
}

/** Rumah teres dua tingkat: anjung, balkoni, pagar dan bumbung genting. */
function teres(b: Pembina, s: Saiz, gaya: 0 | 1 | 2, benih: number) {
  const { w, h, d } = s;
  const r = rawak(benih);
  const depan = d / 2;
  const muka = depan - 2.35;
  const naik = gaya === 2 ? 0 : Math.min(2.1, h * 0.23);
  const cucur = gaya === 2 ? h - 0.75 : h - naik - 0.1;
  const lantai = Math.min(3.2, cucur / 2);
  const tingkapGaya: GayaTingkap = gaya === 0 ? "bidai" : gaya === 1 ? "nako" : "gelongsor";

  b.kotak("jubin", [w, 0.12, d], [0, 0, 0], "#ffffff");
  const luas = w > 11 ? 3 : 2.3;
  const bawah: Bukaan[] = [
    { x: w * 0.24, y: 0.12, w: luas, h: 2.25 },
    { x: 0, y: 0.12, ...PINTU },
  ];
  if (w > 9) bawah.push({ x: -w * 0.27, y: 1, w: 1.8, h: 1.3 });
  const atas: Bukaan[] = [
    { x: w * 0.24, y: lantai + 0.1, w: luas, h: 2.2 },
    { x: -w * 0.24, y: lantai + 0.95, w: w > 9 ? 1.8 : 1.4, h: 1.35 },
  ];
  b.dinding([-w / 2, w / 2], [0, cucur], muka, 0.22, [...bawah, ...atas]);
  bawah.forEach((q, i) => {
    if (i === 1) pintu(b, q, muka);
    else tingkap(b, q, muka, i === 0 ? "gelongsor" : tingkapGaya, benih + i);
    if (i !== 1) jeriji(b, q, muka + 0.04);
  });
  tingkap(b, atas[0], muka, "gelongsor", benih + 5);
  tingkap(b, atas[1], muka, tingkapGaya, benih + 6);

  // Anjung dan balkoni.
  const lebarBalkoni = gaya === 1 ? w : w * 0.52;
  const xBalkoni = gaya === 1 ? 0 : (w - lebarBalkoni) / 2;
  b.kotak("plaster", [w, 0.2, 2.35], [0, lantai - 0.2, muka + 1.175], "dinding");
  b.kotak("kemas", [w + 0.1, 0.12, 0.14], [0, lantai - 0.16, depan], PUTIH);
  for (const x of gaya === 0 ? [-1, 0.04, 1] : [-1, 1])
    b.kotak(
      gaya === 2 ? "plaster" : "kemas",
      [0.26, lantai - 0.32, 0.26],
      [x * (w / 2 - 0.16), 0.12, depan - 0.16],
      gaya === 2 ? "aksen" : PUTIH,
    );
  if (gaya === 2) {
    b.kotak("plaster", [lebarBalkoni, 0.95, 0.12], [xBalkoni, lantai, depan - 0.08], "dinding");
    b.kotak("besi", [lebarBalkoni, 0.05, 0.06], [xBalkoni, lantai + 1.02, depan - 0.08], "#a9aeac");
    b.kotak("plaster", [0.3, cucur - lantai + 0.9, 2.1], [-w * 0.02, lantai, muka + 1.05], "aksen");
  } else {
    b.kotak("kemas", [lebarBalkoni, 0.08, 0.14], [xBalkoni, lantai + 0.92, depan - 0.1], PUTIH);
    if (b.dekat) {
      const n = Math.round(lebarBalkoni / 0.21);
      for (let i = 0; i < n; i++)
        b.tiang("kemas", 0.045, 0.92, [xBalkoni + ((i + 0.5) / n - 0.5) * lebarBalkoni, lantai, depan - 0.1], PUTIH, 7);
    } else b.kotak("kemas", [lebarBalkoni, 0.5, 0.06], [xBalkoni, lantai + 0.2, depan - 0.1], PUTIH);
    if (gaya === 0) {
      // Bumbung kecil di atas separuh anjung yang tiada balkoni.
      b.dalam(-w / 2 + (w - lebarBalkoni) / 2, lantai + 0.62, muka, 0, () =>
        b.kotak("genting", [w - lebarBalkoni + 0.1, 0.09, 2.65], [0, -0.34, 1.2], "aksen", { putarX: 0.26 }),
      );
    }
  }
  for (const x of [-1, 1]) b.kotak("plaster", [0.14, 1.5, 2.35], [x * (w / 2 - 0.07), 0, muka + 1.175], "dinding");

  sisi(b, s, muka, [0, lantai], cucur, benih, tingkapGaya);
  if (gaya === 2) bumbungRata(b, w, d - 2.35 + 0.9, cucur, 0.7, benih);
  else {
    // Balkoni penuh dilindungi bumbung; balkoni separuh terbuka kepada langit.
    const hujung = gaya === 1 ? depan - 0.55 : muka + 0.5;
    b.kotak("cat", [w, 0.06, hujung + depan + 0.2], [0, cucur - 0.02, (hujung - depan) / 2], "#d8d2c2");
    bumbungPelana(b, w, [-depan + 0.1, hujung], cucur, naik, 0.35);
  }
  penyaman(b, gaya === 2 ? -w * 0.24 + 1.25 : 0.08, lantai + 1.1, muka);
  pagarHadapan(b, w, depan - 0.1, Math.min(1.5, w * 0.17));

  // Kehidupan di anjung.
  const anjung = muka + 0.45;
  pasu(b, -w / 2 + 0.45, depan - 0.55, 0.12, benih + 2, 1.25);
  pasu(b, -w / 2 + 0.95, depan - 0.5, 0.12, benih + 3);
  pasu(b, w / 2 - 0.45, depan - 0.5, 0.12, benih + 4, 1.1);
  if (!b.dekat) return;
  b.kotak("kayu", [0.9, 0.5, 0.3], [-w * 0.2, 0.12, muka + 0.18], "#7b5638");
  for (let i = 0; i < 3; i++)
    for (const e of [0, 0.1])
      b.kotak(
        "cat",
        [0.08, 0.06, 0.24],
        [-w * 0.2 - 0.28 + i * 0.27 + e, 0.62, muka + 0.18],
        ["#20242a", "#7d3a2c", "#d6d2c6"][i],
      );
  if (r() > 0.4) {
    // Ampaian dengan kain basuhan.
    const x0 = -w / 2 + 0.5;
    b.kotak("besi", [1.7, 0.025, 0.025], [x0 + 0.9, 1.65, anjung + 0.4], "#c9cbc8");
    for (const e of [0.08, 1.72]) b.kotak("besi", [0.025, 1.55, 0.025], [x0 + e, 0.12, anjung + 0.4], "#c9cbc8");
    for (let i = 0; i < 3; i++) kainSidai(b, x0 + 0.38 + i * 0.53, 1.66, anjung + 0.4, benih * 5 + i);
  }
}

/** Rumah setingkat berbumbung limas dengan serambi. */
function banglo(b: Pembina, s: Saiz, benih: number) {
  const { w, h, d } = s;
  const cucur = Math.min(3.3, h * 0.6);
  const muka = d / 2 - 2.4;
  const [lw, ld] = [w - 1, d - 1];
  const kecil = { w: lw, h, d: ld };
  b.kotak("jubin", [lw, 0.3, ld], [0, 0, 0], "#ffffff");
  const depan: Bukaan[] = [
    { x: 0, y: 0.3, ...PINTU },
    { x: -lw * 0.3, y: 1, w: 2, h: 1.4 },
    { x: lw * 0.3, y: 1, w: 2, h: 1.4 },
  ];
  b.dinding([-lw / 2, lw / 2], [0, cucur], muka, 0.22, depan);
  pintu(b, depan[0], muka);
  tingkap(b, depan[1], muka, "bidai", benih);
  tingkap(b, depan[2], muka, "bidai", benih + 1);
  sisi(b, kecil, muka, [0], cucur, benih, "bidai");
  const hujung = ld / 2 - 0.2;
  for (const x of [-0.48, -0.16, 0.16, 0.48]) {
    b.kotak("kemas", [0.22, cucur - 0.3, 0.22], [x * lw, 0.3, hujung], PUTIH);
    b.kotak("kemas", [0.32, 0.1, 0.32], [x * lw, cucur - 0.22, hujung], PUTIH);
  }
  for (const x of [-1, 1]) {
    b.kotak("kemas", [lw * 0.32, 0.07, 0.12], [x * lw * 0.32, 1.12, hujung], PUTIH);
    if (b.dekat)
      for (let i = 0; i < 12; i++)
        b.kotak("kayu", [0.05, 0.8, 0.05], [x * lw * 0.32 + ((i + 0.5) / 12 - 0.5) * lw * 0.32, 0.3, hujung], PUTIH);
    pasu(b, x * lw * 0.42, hujung - 0.5, 0.3, benih + x, 1.2);
  }
  b.kotak("konkrit", [1.7, 0.15, 0.5], [0, 0, d / 2 - 0.25], "#a9a59a");
  kerusi(b, lw * 0.22, muka + 0.6, 0.3, 0.3, "#8a5a38");
  kerusi(b, lw * 0.36, muka + 0.6, 0.3, -0.3, "#8a5a38");
  b.kotak("kemas", [lw, 0.2, ld], [0, cucur - 0.1, 0], PUTIH);
  bumbungLimas(b, lw, ld, cucur + 0.1, h - cucur - 0.1, 0.48);
}

/** Isi kaki lima dan muka aras bawah bagi satu unit kedai. */
function unitKedai(
  b: Pembina,
  guna: Guna,
  x: number,
  w: number,
  depan: number,
  muka: number,
  tinggi: number,
  benih: number,
) {
  const r = rawak(benih);
  const pintuKaca: Bukaan = { x, y: 0.22, w: w - 0.7, h: tinggi - 0.95 };
  b.dinding([x - w / 2, x + w / 2], [0, tinggi], muka, 0.2, [pintuKaca]);
  const terbuka = ["runcit", "kopi", "bengkel", "salun", "butik"].includes(guna);
  if (terbuka) {
    // Ruang dalam sebenar sedalam 2.4 m.
    const dalam = 2.4;
    const cat =
      { kopi: "#7fa79a", bengkel: "#8b918c", salun: "#c3d0cd", butik: "#e6d6c3" }[guna as string] ?? "#d8c7a2";
    b.berlampu(() => {
      b.kotak(guna === "bengkel" ? "konkrit" : "jubin", [w - 0.2, 0.2, dalam], [x, 0, muka - dalam / 2], "#8d8a80");
      b.kotak("plaster", [w - 0.2, tinggi, 0.08], [x, 0, muka - dalam], cat);
      for (const s of [-1, 1])
        b.kotak("plaster", [0.08, tinggi, dalam], [x + s * (w / 2 - 0.2), 0, muka - dalam / 2], cat);
      b.kotak("cat", [w - 0.2, 0.06, dalam], [x, tinggi - 0.3, muka - dalam / 2], "#e4dcc8");
    });
    pintuGulung(b, pintuKaca, muka, 0.9);
  } else if (guna === "tutup") pintuGulung(b, pintuKaca, muka, 0);
  else {
    tingkap(b, pintuKaca, muka, "jalur", benih);
    if (b.dekat) {
      b.kotak("besi", [0.04, 1.1, 0.08], [x + 0.12, 0.8, muka - 0.05], "#c9cdcb");
      b.kotak("cat", [w - 0.8, 0.34, 0.01], [x, 0.3, muka - 0.13], "aksen");
      b.kotak("cat", [w - 0.8, 0.07, 0.01], [x, 1.32, muka - 0.13], "#e9e6dc");
    }
  }
  const lima = depan - 0.75;
  // Barang di kedai terbuka menerima cahaya lampu kedai.
  if (terbuka) b.berlampu(() => barangKedai(b, guna, x, w, muka, lima, benih, r));
  else barangKedai(b, guna, x, w, muka, lima, benih, r);
}

/** Barang jualan, perabot dan alat di dalam kedai dan di kaki lima. */
function barangKedai(
  b: Pembina,
  guna: Guna,
  x: number,
  w: number,
  muka: number,
  lima: number,
  benih: number,
  r: () => number,
) {
  const tepi = (i: number, n: number) => x + ((i + 0.5) / n - 0.5) * (w - 1);
  if (guna === "runcit") {
    const buah = ["#d8842a", "#b5281f", "#e0b83a", "#6b9a35", "#7a2d4a", "#c9532a"];
    const n = Math.max(3, Math.floor((w - 1.6) / 0.68));
    for (let baris = 0; baris < 2; baris++)
      for (let i = 0; i < n; i++) {
        const xx = tepi(i, n);
        // Laluan ke kaunter, dan celah untuk pembeli berdiri.
        if (Math.abs(xx - x) < 0.55 || i % 6 === 5) continue;
        b.kotak("kayu", [0.62, 0.42 + baris * 0.26, 0.44], [xx, 0.22, muka + 0.72 - baris * 0.46], "#7c5a37");
        petiBuah(
          b,
          xx,
          muka + 0.72 - baris * 0.46,
          0.66 + baris * 0.26,
          buah[(i + baris * 2) % buah.length],
          benih + i + baris * 9,
        );
      }
    for (let y = 0; y < 4; y++) {
      b.kotak("kayu", [w - 0.8, 0.04, 0.34], [x, 0.6 + y * 0.55, muka - 2.15], "#8a6a45");
      if (b.dekat)
        for (let i = 0, n = Math.round((w - 1) / 0.19), jenama = 0, tinggiB = 0.3; i < n; i++) {
          // Barang sejenama disusun berkumpulan tiga hingga empat.
          if (i % 4 === 0 || r() > 0.85) {
            jenama = Math.floor(r() * 7);
            tinggiB = 0.2 + r() * 0.2;
          }
          b.kotak(
            "cat",
            [0.155, tinggiB, 0.16],
            [x + ((i + 0.5) / n - 0.5) * (w - 1), 0.64 + y * 0.55, muka - 2.12],
            ["#9c3226", "#d9b545", "#2f5f80", "#ded8c6", "#4a7440", "#6b4a34", "#c06a2c"][jenama],
          );
        }
    }
    b.orang("penjaga", x + w * 0.2, 0.2, muka - 1.35);
    if (b.dekat) for (let i = 0; i < 5; i++) guniBeras(b, x - w / 2 + 0.72, 0.22 + i * 0.15, muka + 0.72, benih + i);
    // Barang berat di tepi hadapan, rapat pada tiang supaya laluan ke pintu kekal lapang.
    const [kiri, kanan] = [x - w / 2 + 0.56, x + w / 2 - 0.56];
    kratMinuman(b, kiri, lima + 0.16, 0.22, 4, "#7f2219");
    kratMinuman(b, kiri + 0.5, lima + 0.18, 0.22, 2, "#b08429");
    for (let i = 0; i < 3; i++) tongGas(b, kanan - i * 0.37, lima + 0.2, 0.22, i % 2 ? "#d8b23a" : "#3d7a52");
    gantungan(b, x, muka + 0.32, 2.62, Math.min(3.2, w - 2), benih + 4);
  } else if (guna === "kopi") {
    for (const s of [-1, 1]) {
      const xx = x + s * w * 0.25;
      meja(b, xx, lima - 0.15, 0.22);
      for (const [dx, dz, p] of [
        [-0.62, 0, Math.PI / 2],
        [0.62, 0, -Math.PI / 2],
        [0, -0.6, 0],
      ] as const)
        kerusi(b, xx + dx, lima - 0.15 + dz, 0.22, p, s > 0 ? "#a33327" : "#2f6f8f");
    }
    b.kotak("kayu", [w * 0.55, 1, 0.5], [x + w * 0.12, 0.2, muka - 1.5], "#5f3d26");
    b.kotak("kemas", [w * 0.57, 0.05, 0.56], [x + w * 0.12, 1.2, muka - 1.5], "#d9d3c4");
    b.orang("penjaga", x + w * 0.16, 0.2, muka - 1.98);
    b.kotak("cat", [w * 0.5, 0.7, 0.03], [x, 2, muka - 2.32], "#20352f");
    petiMinuman(b, x - w * 0.5 + 0.62, muka - 1.95, 0.2, 0, "#a5281e", benih + 7);
    papanDiri(b, x, lima + 0.2, 0.22, 0.2, benih + 3);
    if (b.dekat) {
      for (let i = 0; i < 5; i++)
        b.tiang("cat", 0.09, 0.3, [x - 0.4 + i * 0.3, 1.25, muka - 1.5], ["#c9a154", "#8d2f25", "#e8e0cc"][i % 3], 10);
      for (let i = 0; i < 6; i++)
        b.kotak(
          "cat",
          [w * 0.18, 0.025, 0.01],
          [x - w * 0.12 + (i % 2) * w * 0.24, 2.12 + Math.floor(i / 2) * 0.18, muka - 2.3],
          "#e6dfc9",
        );
    }
  } else if (guna === "klinik" || guna === "gunting") {
    for (let i = 0; i < 3; i++)
      kerusi(b, x - w * 0.3 + i * 0.5, muka + 0.35, 0.22, 0, guna === "klinik" ? "#3b7f73" : "#2f4f7a");
    pasu(b, x + w * 0.34, muka + 0.4, 0.22, benih, 1.3);
    papanDiri(b, x - w / 2 + 0.85, lima + 0.18, 0.22, 0.25, benih + 5);
    if (guna === "gunting" && b.dekat)
      for (let i = 0; i < 8; i++)
        b.kotak(
          "cat",
          [0.13, 0.075, 0.13],
          [x + w * 0.44, 1.3 + i * 0.075, muka + 0.12],
          ["#b3271e", "#efeae0", "#24508a", "#efeae0"][i % 4],
        );
  } else if (guna === "salun") isiSalun(b, x, w, muka, benih);
  else if (guna === "butik") isiButik(b, x, w, muka, benih);
  else if (guna === "bengkel") {
    for (let i = 0; i < 4; i++) tayar(b, x - w * 0.36, 0.2 + i * 0.17, muka + 0.4, true);
    for (let i = 0; i < 3; i++) tayar(b, x + w * 0.36 - i * 0.06, 0.2 + i * 0.17, muka + 0.45, true);
    for (const [i, cat] of ["#2d5a7a", "#7d2f22"].entries())
      b.tiang("besi", 0.28, 0.86, [x + w / 2 - 0.62 - i * 0.6, 0.22, lima + 0.02], cat, b.dekat ? 18 : 8);
    kadbod(b, x - w / 2 + 0.6, lima, 0.22, 2, benih + 6);
    papanAlat(b, x - w * 0.06, 1.25, muka - 2.31, w * 0.5, 1.15);
    // Meja kerja dengan ragum di bawah papan alat.
    b.kotak("kayu", [w * 0.42, 0.06, 0.55], [x - w * 0.1, 1.0, muka - 2.02], "#7b5c3c");
    for (const s of [-1, 1])
      b.kotak("besi", [0.07, 0.8, 0.45], [x - w * 0.1 + s * w * 0.18, 0.2, muka - 2.02], "#4a5557");
    b.kotak("besi", [0.14, 0.12, 0.2], [x - w * 0.24, 1.06, muka - 1.9], "#2d5a7a");
    b.kotak("besi", [0.7, 0.85, 0.42], [x + w * 0.3, 0.2, muka - 2], "#a8231c");
    if (b.dekat) {
      for (let i = 0; i < 4; i++)
        b.kotak("besi", [0.62, 0.02, 0.02], [x + w * 0.3, 0.34 + i * 0.2, muka - 1.78], "#d2d2cc");
    }
  } else if (guna === "buku") {
    b.kotak("kayu", [1.3, 0.75, 0.5], [x - w * 0.22, 0.22, muka + 0.42], "#8a6a45");
    if (b.dekat)
      for (let i = 0; i < 14; i++)
        b.kotak(
          "cat",
          [0.07, 0.24, 0.17],
          [x - w * 0.22 - 0.58 + i * 0.088, 0.97, muka + 0.42],
          ["#a5332a", "#2c5a7a", "#d9b44a", "#3f7050", "#ddd5c0"][i % 5],
          { putarZ: r() * 0.1 },
        );
    pasu(b, x + w * 0.33, muka + 0.4, 0.22, benih);
    papanDiri(b, x + w / 2 - 0.8, lima + 0.18, 0.22, -0.2, benih + 5);
    kadbod(b, x + w * 0.2, muka + 0.32, 0.22, 3, benih + 2);
  } else {
    pasu(b, x + w * 0.36, lima + 0.2, 0.22, benih, 1.1);
    tampalan(b, x, w, muka - 0.05, benih + 1);
    kadbod(b, x - w / 2 + 0.62, muka + 0.32, 0.22, 4, benih + 2);
    kadbod(b, x - w / 2 + 1.12, muka + 0.3, 0.22, 2, benih + 8);
    alatCuci(b, x + w / 2 - 0.62, muka + 0.3, 0.22);
    kratMinuman(b, x - w / 2 + 1.68, muka + 0.28, 0.22, 2, "#2f5f86");
  }
}

/** Rumah kedai: kaki lima bertiang, beberapa tingkat, birai dan bumbung rata atau genting. */
function kedai(
  b: Pembina,
  s: Saiz,
  { guna, tingkat, gaya, lewat }: Extract<Resipi, { jenis: "kedai" }>,
  benih: number,
): Papan[] {
  const { w, h, d } = s;
  const r = rawak(benih);
  const depan = d / 2 - 0.12;
  const muka = depan - 2;
  const pelana = gaya === 0;
  const atasDinding = h - (pelana ? 1.25 : 0.95);
  const bawah = Math.min(3.7, atasDinding * 0.55);
  const n = guna.length;
  const lebar = w / n;
  b.kotak("jubin", [w, 0.22, 2.1], [0, 0, muka + 1.05], "#ffffff");
  b.kotak("kemas", [w, 0.18, 0.14], [0, 0, depan + 0.02], "#a9a294");
  b.kotak("kemas", [w, 0.12, 2], [0, bawah - 0.12, muka + 1], "#cfc6b2");
  const papan: Papan[] = [];
  const gayaT: GayaTingkap = gaya === 0 ? "bidai" : gaya === 1 ? "gelongsor" : "nako";
  const setingkat = (atasDinding - bawah - 0.15) / Math.max(1, tingkat - 1);
  guna.forEach((g, i) => {
    const x = (i - (n - 1) / 2) * lebar;
    const waktu = lewat && g === "kopi" ? "lewat" : "biasa";
    b.waktu = waktu;
    unitKedai(b, g, x, lebar, depan, muka, bawah, benih + i * 13);
    b.waktu = undefined;
    if (g !== "tutup") {
      // Pintu gulung di tepi hadapan kaki lima, supaya petak buah dan kerusi turut berkunci.
      b.kotak("cat", [lebar - 0.4, 0.26, 0.26], [x, bawah - 0.4, depan - 0.2], "aksen");
      b.bidai([x, bawah - 0.36, depan - 0.2], lebar - 0.42, bawah - 0.63, waktu);
    }
    papan.push({ x, y: bawah + 0.02, z: depan + 0.09, w: lebar - 0.9, h: 0.62 });
  });
  const bukaan: Bukaan[] = [];
  const bilangan = Math.max(2, Math.round(w / 2.3));
  for (let t = 0; t < tingkat - 1; t++)
    for (let i = 0; i < bilangan; i++)
      bukaan.push({
        x: ((i + 0.5) / bilangan - 0.5) * (w - 0.5),
        y: bawah + 0.95 + t * setingkat,
        w: gaya === 1 ? 1.6 : 1.05,
        h: Math.min(1.55, setingkat - 1.15),
      });
  b.dinding([-w / 2, w / 2], [bawah - 0.35, atasDinding], depan, 0.24, bukaan);
  bukaan.forEach((q, i) => {
    tingkap(b, q, depan, gayaT, benih + i * 3);
    if (gaya !== 0) b.kotak("kemas", [q.w + 0.36, 0.08, 0.5], [q.x, q.y + q.h + 0.12, depan + 0.2], PUTIH);
    else if (b.dekat) b.kotak("kemas", [q.w + 0.28, 0.12, 0.18], [q.x, q.y + q.h + 0.02, depan + 0.04], PUTIH);
    // Aras pertama dikhaskan untuk papan nama.
    if (i >= bilangan && r() > 0.6)
      penyaman(b, q.x + (i % bilangan === bilangan - 1 ? -1.05 : 1.05), q.y - 0.55, depan);
  });
  for (let i = 0; i <= n; i++) {
    const x = Math.max(-w / 2 + 0.2, Math.min(w / 2 - 0.2, (i - n / 2) * lebar));
    b.kotak("plaster", [0.4, bawah, 0.4], [x, 0, depan - 0.18], "dinding");
    b.kotak("kemas", [0.5, 0.34, 0.5], [x, 0.18, depan - 0.18], PUTIH);
    b.kotak("kemas", [0.5, 0.1, 0.5], [x, bawah - 0.55, depan - 0.18], PUTIH);
    if (gaya !== 1) b.kotak("plaster", [0.36, atasDinding - bawah, 0.1], [x, bawah, depan + 0.04], "dinding");
  }
  for (let t = 0; t < tingkat; t++) {
    const y = t === tingkat - 1 ? atasDinding - 0.12 : bawah + 0.76 + t * setingkat;
    b.kotak("kemas", [w, 0.09, 0.28], [0, y, depan + 0.1], PUTIH);
    b.kotak("kemas", [w, 0.07, 0.16], [0, y - 0.1, depan + 0.06], PUTIH);
  }
  pasanganMuka(b, { w, depan, bawah, atas: atasDinding, rata: !pelana }, benih);
  const kecil = { w, h, d };
  sisi(
    b,
    kecil,
    depan,
    Array.from({ length: tingkat }, (_, t) => (t ? bawah + (t - 1) * setingkat : 0)),
    atasDinding,
    benih,
    gayaT,
  );
  if (pelana) bumbungPelana(b, w, [-d / 2 + 0.1, depan], atasDinding, 1.2, 0.3);
  else {
    bumbungRata(b, w, d - 0.12, atasDinding, 0.85, benih);
    if (gaya === 2) {
      b.kotak("plaster", [w * 0.42, 0.45, 0.22], [0, atasDinding + 0.6, depan - 0.08], "dinding");
      b.kotak("kemas", [w * 0.46, 0.1, 0.34], [0, atasDinding + 0.95, depan - 0.08], PUTIH);
    }
  }
  // Kanopi kain di hadapan kaki lima, di atas kepala pejalan kaki.
  guna.forEach((g, i) => {
    if (g === "tutup" || g === "klinik") return;
    const x = papan[i].x;
    for (let k = 0; k < 10; k++)
      b.kotak(
        "cat",
        [(lebar - 0.6) / 10, 0.02, 1.15],
        [x + ((k + 0.5) / 10 - 0.5) * (lebar - 0.6), bawah - 0.48, depan + 0.5],
        k % 2 ? "#e9e2cf" : "aksen",
        { putarX: 0.3 },
      );
  });
  return papan;
}

/** Flat kos rendah: koridor terbuka, jemuran, penyaman udara dan tangga. */
function flat(b: Pembina, s: Saiz, benih: number): Papan[] {
  const { w, h, d } = s;
  const r = rawak(benih);
  const tingkat = 6;
  const atas = h - 1.6;
  const t = atas / tingkat;
  const depan = d / 2 - 0.05;
  const muka = depan - 1.5;
  const unit = 4;
  const lebar = w / unit;
  const bukaan: Bukaan[] = [];
  for (let i = 0; i < tingkat; i++)
    for (let u = 0; u < unit; u++) {
      const x = (u - (unit - 1) / 2) * lebar;
      if (i === 0 && (u === 1 || u === 2)) {
        if (u === 1) bukaan.push({ x: 0, y: 0.15, w: 2.4, h: 2.3 });
        continue;
      }
      bukaan.push({ x: x - 0.62, y: i * t + 0.15, w: 0.9, h: 2.05 }, { x: x + 0.55, y: i * t + 1, w: 1, h: 1.15 });
    }
  // Koridor diterangi lampu kalimantang pada setiap tingkat.
  b.berlampu(() => {
    b.dinding([-w / 2, w / 2], [0, atas], muka, 0.2, bukaan);
    bukaan.forEach((q, i) => {
      if (q.w > 2) tingkap(b, q, muka, "jalur", benih);
      else if (q.h > 2) pintu(b, q, muka);
      else {
        tingkap(b, q, muka, "nako", benih + i);
        jeriji(b, q, muka + 0.05, "#dcdad0");
      }
    });
    b.kotak("jubin", [w, 0.15, 1.5], [0, 0, muka + 0.75], "#ffffff");
  });
  for (let i = 1; i <= tingkat; i++)
    for (const s of [-1, 1]) b.kotak("lampu", [1.1, 0.05, 0.09], [(s * w) / 4, i * t - 0.23, muka + 0.55], "#f4f1e2");
  for (let i = 1; i <= tingkat; i++) {
    const y = i * t;
    b.kotak("plaster", [w, 0.16, 1.55], [0, y - 0.16, muka + 0.78], "dinding");
    if (i === tingkat) continue;
    b.kotak("plaster", [w, 0.95, 0.12], [0, y, depan - 0.06], i % 2 ? "aksen" : "dinding");
    b.kotak("kemas", [w + 0.04, 0.07, 0.2], [0, y + 0.95, depan - 0.06], PUTIH);
    for (let u = 0; u < unit; u++) {
      const x = (u - (unit - 1) / 2) * lebar;
      if (r() > 0.45) {
        for (let k = 0; k < 3; k++)
          kainSidai(b, x - 0.58 + k * 0.56, y + 1.03, depan + 0.03, benih + i * 41 + u * 7 + k);
      } else if (r() > 0.5) pasu(b, x, depan - 0.2, y + 1.02, benih + i * 7 + u, 0.8);
    }
  }
  for (let u = 0; u <= unit; u++)
    b.kotak(
      "plaster",
      [0.24, atas, 0.36],
      // Muka tiang menonjol sedikit daripada balkoni dan lantai koridor supaya permukaannya tidak bertindih.
      [Math.max(-w / 2 + 0.105, Math.min(w / 2 - 0.105, (u - unit / 2) * lebar)), 0, depan - 0.15],
      "dinding",
    );
  sisi(
    b,
    s,
    muka,
    Array.from({ length: tingkat }, (_, i) => i * t),
    atas,
    benih,
    "nako",
  );
  bumbungRata(b, w, d - 0.1, atas, 0.7, benih);
  b.kotak("plaster", [2.8, 1.5, 2.6], [w * 0.28, atas, -d * 0.18], "dinding");
  return [{ x: 0, y: t + 0.48, z: depan + 0.06, w: w * 0.52, h: 0.72 }];
}

/** Menara pejabat atau pangsapuri dengan podium. */
function pejabat(b: Pembina, s: Saiz, gaya: 0 | 1 | 2 | 3, benih: number): Papan[] {
  const { w, h, d } = s;
  const podium = 4.4;
  const atas = h - 2.4;
  const tingkat = Math.round((atas - podium) / 3.3);
  const t = (atas - podium) / tingkat;
  for (const [lebar, jarak, putar] of [
    [w, d / 2, 0],
    [w, d / 2, Math.PI],
    [d, w / 2, Math.PI / 2],
    [d, w / 2, -Math.PI / 2],
  ] as const) {
    b.dalam(Math.sin(putar) * jarak, 0, Math.cos(putar) * jarak, putar, () => {
      const hadapan = putar === 0;
      const lobi: Bukaan[] = [-0.3, 0, 0.3].map((f) => ({ x: f * lebar, y: 0.2, w: lebar * 0.25, h: podium - 1.3 }));
      b.dinding([-lebar / 2, lebar / 2], [0, podium], -0.25, 0.3, lobi, gaya === 1 ? "aksen" : "dinding", "konkrit");
      for (const q of lobi) tingkap(b, q, -0.25, "jalur", benih);
      b.kotak("kemas", [lebar, 0.24, 0.5], [0, podium - 0.12, -0.2], PUTIH);
      if (hadapan) {
        b.kotak("besi", [lebar * 0.42, 0.14, 1.3], [0, podium - 1.05, 0.35], "#4d5553");
        for (const x of [-1, 1]) pasu(b, x * lebar * 0.42, 0.05, 0, benih + x, 1.5);
      }
      if (gaya === 1) {
        // Dinding kaca dengan sirip menegak.
        b.kotak("kaca", [lebar - 0.4, atas - podium, 0.04], [0, podium, -0.3], "#d5e6e6");
        const n = Math.round(lebar / 1.35);
        for (let i = 0; i <= n; i++)
          b.kotak("besi", [0.09, atas - podium, 0.26], [(i / n - 0.5) * (lebar - 0.4), podium, -0.18], "#8e9896");
        for (let i = 0; i <= tingkat; i++)
          b.kotak("besi", [lebar - 0.4, 0.42, 0.1], [0, podium + i * t - 0.2, -0.24], "aksen");
        return;
      }
      const n = gaya === 2 ? 3 : Math.round(lebar / 2.4);
      const bukaan: Bukaan[] = [];
      for (let i = 0; i < tingkat; i++)
        for (let k = 0; k < (gaya === 0 ? 1 : n); k++)
          bukaan.push({
            x: gaya === 0 ? 0 : ((k + 0.5) / n - 0.5) * (lebar - 0.6),
            y: podium + i * t + (gaya === 2 ? 0.12 : 0.95),
            w: gaya === 0 ? lebar - 1.3 : gaya === 2 ? 2.2 : (lebar / n) * 0.66,
            h: gaya === 2 ? 2.2 : t - 1.35,
          });
      b.dinding([-lebar / 2, lebar / 2], [podium, atas], -0.12, 0.26, bukaan);
      bukaan.forEach((q, i) => {
        tingkap(b, q, -0.12, "jalur", benih + i);
        if (gaya === 2) {
          b.kotak("plaster", [2.9, 0.14, 1], [q.x, q.y - 0.14, 0.3], "dinding");
          b.kotak("besi", [2.9, 0.05, 0.05], [q.x, q.y + 0.98, 0.76], "#767d7b");
          b.kotak("kaca", [2.86, 0.86, 0.02], [q.x, q.y + 0.08, 0.76], "#c3d6d4");
          if (b.dekat && i % 3 === 0) penyaman(b, q.x + 1, q.y, -0.1);
        } else if (gaya === 0) b.kotak("kemas", [lebar + 0.05, 0.14, 0.55], [0, q.y + q.h + 0.05, 0.05], PUTIH);
        else if (b.dekat) b.kotak("kemas", [q.w + 0.2, 0.07, 0.3], [q.x, q.y - 0.07, -0.02], PUTIH);
      });
      if (gaya === 3)
        for (let k = 0; k <= n; k++)
          b.kotak("plaster", [0.3, atas - podium, 0.3], [(k / n - 0.5) * (lebar - 0.6), podium, 0], "aksen");
    });
  }
  bumbungRata(b, w, d, atas, 1.1, benih);
  b.kotak("plaster", [w * 0.4, 2.2, d * 0.36], [-w * 0.12, atas, d * 0.1], "dinding");
  if (b.dekat || gaya === 1) b.tiang("besi", 0.05, 2.2, [w * 0.3, atas + 0.1, d * 0.2], "#b13a2c", 6);
  return [{ x: 0, y: podium - 0.86, z: d / 2 + 1.02, w: w * 0.4, h: 0.5 }];
}

/** Alat, tayar dan tong minyak di petak kiri bengkel. */
function isiBengkel(b: Pembina, w: number, depan: number) {
  const kiri = -w / 4;
  papanAlat(b, kiri, 1.2, depan - 4.5, 2.3, 1.2);
  b.kotak("besi", [2.2, 0.08, 0.6], [kiri, 0.92, depan - 4.2], "#6b716f");
  b.kotak("besi", [0.9, 0.9, 0.5], [kiri - 1.4, 0.12, depan - 3.9], "#a8231c");
  for (let i = 0; i < 5; i++) tayar(b, kiri + 1.75, 0.12 + i * 0.17, depan - 1.1, true);
  for (let i = 0; i < 4; i++) tayar(b, -w / 2 + 0.55, 0.12 + i * 0.17, depan + 0.02 - 0.5, true);
  for (const [x, c] of [
    [kiri + 1.6, "#2d5a7a"],
    [kiri + 0.95, "#a33327"],
  ] as const) {
    b.tiang("besi", 0.29, 0.88, [x, 0.12, depan - 3.9], c, b.dekat ? 18 : 8);
    if (b.dekat) for (const y of [0.4, 0.7]) b.tiang("besi", 0.305, 0.03, [x, y, depan - 3.9], c, 18);
  }
  if (b.dekat) {
    b.kotak("cat", [1.4, 0.05, 0.12], [kiri, 3.05, depan - 2.2], "#f2f0e4");
    b.kotak("cat", [0.16, 0.02, 0.6], [kiri + 0.3, 0.125, depan - 2], "#2b2a28");
  }
}

/** Bengkel zink dua petak dengan ruang kerja sebenar. */
function bengkel(b: Pembina, s: Saiz, benih: number): Papan[] {
  const { w, h, d } = s;
  const depan = d / 2 - 0.1;
  const lebar = w / 2;
  const dinding = h - 0.2;
  const pintuB: Bukaan[] = [-1, 1].map((x) => ({ x: (x * lebar) / 2, y: 0.12, w: lebar - 0.7, h: 2.85 }));
  b.kotak("konkrit", [w, 0.12, d], [0, 0, 0], "#87857d");
  b.dinding([-w / 2, w / 2], [0, dinding], depan, 0.16, pintuB, "dinding", "zink");
  pintuB.forEach((q, i) => pintuGulung(b, q, depan, i ? 0.42 : 0.93, "#7f8b8d"));
  for (const [lb, x, z, p] of [
    [w, 0, -d / 2 + 0.05, Math.PI],
    [d - 0.2, w / 2 - 0.02, 0, Math.PI / 2],
    [d - 0.2, -w / 2 + 0.02, 0, -Math.PI / 2],
  ] as const)
    b.dalam(x, 0, z, p, () => {
      const q: Bukaan[] = [-0.26, 0.26].map((f) => ({ x: f * lb, y: 2.1, w: 1.6, h: 0.85 }));
      b.dinding([-lb / 2, lb / 2], [0, dinding], 0, 0.12, q, "dinding", "zink");
      q.forEach((o, i) => tingkap(b, o, 0, "nako", benih + i));
      b.kotak("konkrit", [lb, 0.7, 0.2], [0, 0, 0.02], "#9b988e");
    });
  b.kotak("cat", [w - 0.3, 0.05, 0.05], [0, 0.1, depan - 4.6], "#5a5f5c");
  b.berlampu(() => {
    b.kotak("zink", [w - 0.3, dinding, 0.08], [0, 0, depan - 4.6], "#8d9690");
    b.kotak("konkrit", [w - 0.5, 0.01, 4.4], [0, 0.12, depan - 2.35], "#87857d");
    isiBengkel(b, w, depan);
  });
  const naik = 1;
  const sudut = Math.atan2(naik, d / 2);
  for (const p of [0, Math.PI])
    b.dalam(0, dinding + naik, 0, p, () => {
      const L = (d / 2 + 0.45) / Math.cos(sudut);
      b.kotak("zink", [w + 0.5, 0.05, L], [0, -Math.sin(sudut) * (L / 2), (Math.cos(sudut) * L) / 2], "#9da7a4", {
        putarX: sudut,
      });
      b.kotak("besi", [w + 0.5, 0.12, 0.12], [0, -Math.sin(sudut) * L - 0.12, Math.cos(sudut) * L], "#6f7673");
    });
  return [{ x: 0, y: h - 1.35, z: depan + 0.1, w: 6.1, h: 0.92 }];
}

/** Bina satu susunan. `dekat` menambah barang kecil yang hanya kelihatan dari jarak dekat. */
export function binaBangunan(resipi: Resipi, saiz: Saiz, benih: number, dekat: boolean) {
  const b = new Pembina(dekat);
  let papan: Papan[] = [];
  if (resipi.jenis === "teres") teres(b, saiz, resipi.gaya, benih);
  else if (resipi.jenis === "banglo") banglo(b, saiz, benih);
  else if (resipi.jenis === "kedai") papan = kedai(b, saiz, resipi, benih);
  else if (resipi.jenis === "flat") papan = flat(b, saiz, benih);
  else if (resipi.jenis === "pejabat") papan = pejabat(b, saiz, resipi.gaya, benih);
  else if (resipi.jenis === "bengkel") papan = bengkel(b, saiz, benih);
  else if (resipi.jenis === "kilang") papan = kilang(b, saiz, resipi.gaya);
  else if (resipi.jenis === "pusat") papan = pusatIndustri(b, saiz, benih);
  else if (resipi.jenis === "stesen") papan = STESEN[resipi.bahagian](b);
  else if (resipi.jenis === "lot") papan = lotKejiranan(b, resipi.rupa, benih);
  else if (resipi.jenis === "pagar") pagarKilang(b);
  else timbunanKontena(b, benih);
  return { geometri: b.siap(), papan, tempat: b.tempat as readonly TempatOrang[] };
}
