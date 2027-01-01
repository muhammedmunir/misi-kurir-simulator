/**
 * Kereta yang dilukis dengan kod: badan dan empat roda, penuh dan ringan. `scripts/jana-kereta.ts` menulisnya ke
 * `public/aset/jalan`, jadi telefon hanya memuat fail kecil dan tidak perlu mengira bentuknya.
 */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { cerminKemas } from "./cermin";
import { type Ciri, Kepingan, type P2, Tindan, bulatan, lengkung, poligon } from "./kereta-bentuk";
import { type NamaKereta, REKA_KERETA, type RekaKereta } from "./kereta-reka";

interface Roda {
  z: number;
  y: number;
  r: number;
  x: number;
}

/** Warna, kekasaran, logam, dan topeng (kaca, lampu, cat) setiap bahan. */
const PETAK: Record<string, [warna: string, kasar: number, logam: number, topeng?: "kaca" | "lampu" | "cat"]> = {
  cat: ["#ffffff", 0.5, 0, "cat"],
  kaca: ["#0a0d0e", 0.05, 0, "kaca"],
  celah: ["#050606", 0.9, 0],
  getah: ["#0b0c0d", 0.75, 0],
  plastik: ["#1c1e20", 0.62, 0],
  kilat: ["#08090a", 0.14, 0],
  krom: ["#d9dcde", 0.13, 1],
  kromGelap: ["#8b9094", 0.22, 1],
  rumahLampu: ["#15181b", 0.2, 0, "lampu"],
  kanta: ["#f2f5f7", 0.06, 0, "lampu"],
  pemantul: ["#c9ced2", 0.14, 1],
  jingga: ["#9a4208", 0.15, 0],
  merah: ["#9d0c12", 0.12, 0, "lampu"],
  merahGelap: ["#4a060a", 0.2, 0, "lampu"],
  putih: ["#dfe2e2", 0.15, 0],
  tayar: ["#151617", 0.92, 0],
  rim: ["#b4b9bd", 0.3, 0.9],
  rimGelap: ["#26282a", 0.55, 0.4],
  cakera: ["#85898c", 0.35, 0.9],
  angkup: ["#33363a", 0.5, 0.5],
  bawah: ["#0b0c0c", 0.95, 0],
  cermin: ["#a9bac4", 0.04, 1],
};
const NAMA_PETAK = Object.keys(PETAK);
/** Petak tekstur 16 x 16 sepadan dengan pembahagian UV semasa kereta jauh dicantum (`armada.ts`). */
const PETAK_UV = 16;
/**
 * Setiap bahan ada empat petak: baris ganjil berpusing bersama pintu pemandu, dan empat baris kedua ialah penutup belakang.
 */
const BARIS_BUT = 4;
const uv = (m: string, pintu: boolean, but = false): P2 => {
  const i = NAMA_PETAK.indexOf(m);
  if (i < 0) throw new Error(`Bahan kereta tidak dikenali: ${m}`);
  return [
    ((i % PETAK_UV) + 0.5) / PETAK_UV,
    (Math.floor(i / PETAK_UV) * 2 + (pintu ? 1 : 0) + (but ? BARIS_BUT : 0) + 0.5) / PETAK_UV,
  ];
};

/** Kandungan RGBA tekstur petak: warna (sRGB), sifat (g = kasar, b = logam) dan topeng (kaca, pintu, lampu, cat). */
export function petakKereta(cat: readonly number[]) {
  const n = PETAK_UV * PETAK_UV * 4;
  const [warna, sifat, topeng] = [new Uint8Array(n), new Uint8Array(n), new Uint8Array(n)];
  const c = new THREE.Color();
  NAMA_PETAK.forEach((m, i) => {
    const [hex, kasar, logam, jenis] = PETAK[m];
    if (m === "cat") c.setRGB(cat[0], cat[1], cat[2]);
    else c.set(hex);
    const kod = c.getHex(THREE.SRGBColorSpace);
    for (const baris of [0, 1, BARIS_BUT, BARIS_BUT + 1]) {
      const pintu = baris % 2;
      const k = ((Math.floor(i / PETAK_UV) * 2 + baris) * PETAK_UV + (i % PETAK_UV)) * 4;
      warna.set([kod >> 16, (kod >> 8) & 255, kod & 255, 255], k);
      sifat.set([255, Math.round(kasar * 255), Math.round(logam * 255), 255], k);
      // Alfa 63 dibaca sebagai sifar oleh shader; sifar sebenar membuang warna piksel itu di sesetengah pelayar.
      topeng.set([jenis === "kaca" ? 255 : 0, pintu * 255, jenis === "lampu" ? 255 : 0, jenis === "cat" ? 255 : 63], k);
    }
  });
  return { sisi: PETAK_UV, warna, sifat, topeng };
}

const kotak = (w: number, h: number, d: number, r: number) =>
  new RoundedBoxGeometry(w, h, d, 1, Math.min(r, w / 2.1, h / 2.1, d / 2.1));
const SEMUA = NAMA_PETAK;
const depanSahaja: Ciri["had"] = (_x, _y, z, ny) => z > 0 && ny < 0.86;
const belakangSahaja: Ciri["had"] = (_x, _y, z, ny) => z < 0 && ny < 0.86;

/** Garis yang turut dihadkan oleh kedudukan z pada sisi kereta. */
function berhujung(c: Ciri, hujung: readonly P2[], arah: 1 | -1): Ciri {
  const had = lengkung(hujung);
  return { ...c, nilai: (b) => Math.max(c.nilai(b), arah * (had(b[1]) - b[2])) };
}

/** Lengkung roda: lubang, bibir yang licin, dan ruang gelap di dalamnya. */
function lengkungRoda(k: Kepingan, t: Tindan, r: RekaKereta, w: Roda, halus: boolean) {
  const jejari = w.r + r.celahRoda;
  const luar = jejari + 0.05;
  k.lapis(
    bulatan("sisi", w.z, w.y, luar, (x) => x > 0.3),
    { isi: null, dari: SEMUA },
  );
  const n = halus ? 20 : 10;
  const keratan: P2[] = halus
    ? [
        [jejari + 0.004, -0.03],
        [jejari, 0.002],
        [jejari + 0.004, 0.0095],
        [jejari + 0.013, 0.011],
        [jejari + 0.032, 0.003],
        [luar + 0.001, 0],
        // Lidah di bawah badan menutup celah halus di tempat kedua-dua permukaan bertemu.
        [luar + 0.02, -0.006],
      ]
    : [
        [jejari, -0.02],
        [jejari + 0.006, 0.01],
        [luar + 0.001, 0],
        [luar + 0.03, -0.012],
      ];
  const y0 = t.p.bawah;
  const sudut = (rho: number, i: number) => {
    const d = Math.asin(Math.min(1, (w.y - y0) / rho));
    return -d + ((Math.PI + 2 * d) * i) / n;
  };
  const baris: [number, number, number][][] = [];
  const tepi: [number, number, number, number, number, number][] = [];
  for (let i = 0; i <= n; i++) {
    baris.push(
      keratan.map(([rho, keluar]) => {
        const a = sudut(rho, i);
        const [y, z] = [w.y + rho * Math.sin(a), w.z + rho * Math.cos(a)];
        return [t.sisi(y, z) + keluar, y, z];
      }),
    );
    const [x, y, z] = baris[i][keratan.length - 2];
    tepi.push([x, y, z, ...t.normal(x, y, z)]);
  }
  k.jaring(baris, r.bibir, false, tepi);
  const dalam = 0.46;
  k.jaring(
    baris.map((b) => {
      const [x, y, z] = b[0];
      return [
        [dalam, y, z],
        [x, y, z],
      ];
    }),
    "bawah",
  );
  k.jaring(
    baris.map((b) => [
      [dalam, w.y, w.z],
      [dalam, b[0][1], b[0][2]],
    ]),
    "bawah",
  );
  return jejari;
}

/** Bilah mendatar yang mengikut lengkung muka kereta. */
function bilah(
  k: Kepingan,
  t: Tindan,
  y: number,
  separuh: number,
  tinggi: number,
  undur: number,
  m: string,
  n: number,
) {
  const baris = Array.from({ length: n + 1 }, (_, i) => {
    const x = separuh * (1 - i / n);
    const z = t.muka(x, y, 1) - undur;
    const h = tinggi / 2;
    return [
      [x, y - h, z - 0.016],
      [x, y - h * 0.7, z],
      [x, y + h * 0.7, z],
      [x, y + h, z - 0.016],
    ] as [number, number, number][];
  });
  // Dari luar ke tengah: lajur naik ke atas, jadi mukanya menghala ke hadapan.
  k.jaring([...baris].reverse(), m);
}

function lampuDepan(k: Kepingan, t: Tindan, { lampu }: RekaKereta, halus: boolean) {
  const muka = berhujung(poligon("muka", lampu.muka, 0.018, depanSahaja), lampu.hujung, 1);
  k.lapis(muka, { isi: "rumahLampu", jalur: [0.006, "celah"], lekuk: 0.007 });
  if (lampu.isyarat)
    k.lapis(poligon("muka", lampu.isyarat, 0.01, depanSahaja), { isi: "pemantul", dari: ["rumahLampu"] });
  if (lampu.jalur)
    k.lapis(poligon("muka", [...lampu.jalur, [1.2, 0], [0, 0]], 0, depanSahaja), {
      jalur: [0.0085, "kanta"],
      dari: ["rumahLampu"],
    });
  for (const [x, y, r] of lampu.mentol) {
    k.lapis(bulatan("muka", x, y, r, depanSahaja), {
      isi: "kanta",
      jalur: [r * 0.24, "pemantul"],
      dari: ["rumahLampu"],
    });
    if (!halus) continue;
    const z = t.muka(x, y, 1) - 0.014;
    const [nx, , nz] = t.normal(x, y, z);
    k.tambah(
      new THREE.SphereGeometry(r * 0.72, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2)
        .rotateX(Math.PI / 2)
        .scale(1, 1, 0.62)
        .rotateY(Math.atan2(nx, nz) * 0.6)
        .translate(x, y, z),
      "kanta",
    );
  }
}

function lampuBelakang(k: Kepingan, { ekor }: RekaKereta, halus: boolean) {
  const muka = berhujung(poligon("muka", ekor.muka, 0.018, belakangSahaja), ekor.hujung, -1);
  k.lapis(muka, { isi: "merah", jalur: [0.006, "celah"], lekuk: -0.004, dari: ["cat", "celah"] });
  // Gelang terang mengelilingi isi yang lebih gelap, seperti pemandu cahaya lampu belakang sebenar.
  if (halus) k.lapis({ ...muka, nilai: (b) => muka.nilai(b) + 0.021 }, { isi: "merahGelap", dari: ["merah"] });
  const dari = ["merah", "merahGelap"];
  k.lapis(poligon("muka", ekor.putih, 0.006, belakangSahaja), { isi: "putih", dari });
  if (ekor.jingga) k.lapis(poligon("muka", ekor.jingga, 0.006, belakangSahaja), { isi: "jingga", dari });
}

/** Muka belakang: lekuk plat nombor, jalur krom di atasnya, bampar bawah dan pemantul. */
function mukaBelakang(k: Kepingan, { belakang: b }: RekaKereta, halus: boolean) {
  const [lebar, bawah, atas] = b.plat;
  const empat = (x: number, y0: number, y1: number, x1 = x): P2[] => [
    [-1, y0],
    [x, y0],
    [x1, y1],
    [-1, y1],
  ];
  if (!b.platX)
    k.lapis(poligon("muka", empat(lebar, bawah, atas), 0.022, belakangSahaja), { jalur: [0.016, "cat"], lekuk: 0.014 });
  if (b.krom && halus)
    k.lapis(poligon("muka", empat(lebar + 0.03, atas + 0.004, atas + 0.022), 0.008, belakangSahaja), {
      isi: "krom",
      jalur: [0.004, "krom"],
      lekuk: -0.006,
    });
  k.lapis(poligon("muka", empat(b.diffuser[0], 0, b.diffuser[1], b.diffuser[0] - 0.05), 0.02, belakangSahaja), {
    isi: "plastik",
    jalur: [0.008, "celah"],
    lekuk: 0.006,
  });
  const [x, y] = b.pemantul;
  k.lapis(
    poligon(
      "muka",
      [
        [x - 0.075, y - 0.014],
        [x + 0.075, y - 0.014],
        [x + 0.075, y + 0.014],
        [x - 0.075, y + 0.014],
      ],
      0.006,
      belakangSahaja,
    ),
    { isi: "merahGelap", dari: ["cat", "plastik"] },
  );
}

function badanKereta(nama: NamaKereta, roda: readonly Roda[], halus: boolean): Kepingan {
  const r: RekaKereta = REKA_KERETA[nama];
  const t = new Tindan(r.badan);
  const u = new Tindan(r.rumah);
  const k = new Kepingan(halus ? 0.0012 : 0.007);
  k.tindan(t, halus ? 64 : 30, halus ? [3, 6] : [1, 4], halus ? 5 : 3);
  const celah = halus ? 0.005 : 0.007;

  // Garis bonet dan but dipotong sebelum bumbung wujud, supaya ia tidak naik ke cermin.
  k.celah(
    poligon("atas", r.bonet, 0.05, (_x, _y, z, ny) => z > 0.6 && ny > 0.45),
    celah,
  );
  const celahBut = () => k.celah(poligon("muka", r.but, 0.03, belakangSahaja), celah);
  if (r.butAtas) celahBut();
  if (r.butAtas)
    k.celah(
      poligon("atas", r.butAtas, 0.02, (_x, _y, z, ny) => z < -1 && ny >= 0.86),
      celah,
    );

  // Bukaan kabin: dek di bawah bumbung dibuang, kecuali papan di hujung cermin depan dan belakang.
  const [depan, belakang] = r.ruang;
  // Dinding rumah condong, jadi jaraknya dinilai pada aras dek yang sebenar; baki dek kelihatan dari tempat pemandu.
  const keDinding = (b: readonly number[]) => u.jarak(b[0], Math.max(u.p.bawah, b[1]), b[2]);
  const dek: Ciri["had"] = (_x, y, _z, ny) => ny > 0.8 && y > u.p.bawah - 0.05;
  const keRumah: Ciri = {
    paksi: "atas",
    kotak: [-1, 2, -4, 4],
    had: dek,
    nilai: (b) => Math.max(keDinding(b) + 0.004, b[2] - depan, belakang - b[2]),
  };
  k.lapis(keRumah, { isi: null });
  k.lapis({ ...keRumah, nilai: (b) => keDinding(b) + 0.002 }, { isi: "plastik" });

  k.tindan(u, halus ? 44 : 26, halus ? [2, 6] : [1, 4], halus ? 4 : 2);
  // Kaki cermin depan: plastik hitam tempat pengelap berehat.
  const kakiCermin = r.cerminDepan[0][1] + 0.014;
  k.lapis(
    poligon(
      "muka",
      [
        [-1, 0],
        [r.cerminDepan[1][0] + 0.03, 0],
        [r.cerminDepan[1][0] + 0.03, kakiCermin],
        [-1, kakiCermin],
      ],
      0.01,
      (_x, y, z, ny) => z > u.p.pusat + 0.5 && y > u.p.bawah - 0.01 && ny < 0.86,
    ),
    { isi: "plastik" },
  );
  for (const w of roda) lengkungRoda(k, t, r, w, halus);

  // Panel: pintu, bonet, but dan bampar.
  r.pintu.forEach((p, i) =>
    k.celah(
      poligon("sisi", p, 0.035, (x) => x > 0.45),
      celah,
      i === 0,
    ),
  );
  if (!r.butAtas) celahBut();
  // Garis bampar: kawasan di bawahnya dipotong, dan hanya tepi atasnya jatuh pada badan.
  const but = poligon("muka", r.but, 0.03);
  for (const b of r.bampar) {
    const c = poligon("sisi", [...b, [b[b.length - 1][0], -1], [b[0][0], -1]], 0, (x) => x > 0.2);
    if (b[0][0] > 0) k.celah(c, celah);
    // Di belakang, garisnya berhenti pada tepi but.
    else {
      const bawah: Ciri = { ...c, nilai: (p) => c.nilai(p) + celah };
      const luarBut = (b: Ciri): Ciri => ({ ...b, nilai: (p) => Math.max(b.nilai(p), -but.nilai(p)) });
      // Belah pada kedua-dua tepi dahulu; jalur senipis ini terlepas jika dicari terus.
      k.lapis(c, {}).lapis(bawah, {});
      k.lapis(luarBut({ ...c, nilai: (p) => Math.max(c.nilai(p), -bawah.nilai(p)) }), { isi: "celah" });
    }
  }

  // Cermin.
  const kaca = { isi: "kaca", jalur: [0.011, "getah"], lekuk: 0.005 } as const;
  k.lapis(
    poligon("muka", r.cerminDepan, 0.06, (_x, y, z) => z > u.p.pusat + 0.25 && y > u.p.bawah),
    {
      isi: "kaca",
      jalur: [halus ? 0.024 : 0.018, "kilat"],
      lekuk: 0.003,
    },
  );
  k.lapis(
    poligon("muka", r.cerminBelakang, 0.05, (_x, y, z) => z < u.p.pusat - 0.4 && y > u.p.bawah),
    {
      isi: "kaca",
      jalur: [halus ? 0.022 : 0.018, "kilat"],
      lekuk: 0.003,
    },
  );
  const sisi: Ciri["had"] = (x, y) => x > 0.4 && y > u.p.bawah;
  if (r.bingkai) {
    if (r.krom && halus) k.lapis(poligon("sisi", r.bingkai, 0.03, sisi), { jalur: [0.007, "krom"] });
    k.lapis(poligon("sisi", r.bingkai, 0.03, sisi), { isi: "kilat" });
  }
  for (const p of r.tingkap) k.lapis(poligon("sisi", p, 0.022, sisi), { ...kaca, dari: ["cat", "kilat"] });

  // Dua daun pintu van bertemu di tengah.
  if (nama === "van" && halus)
    k.lapis(
      poligon(
        "muka",
        [
          [-1, 0.62],
          [0.003, 0.62],
          [0.003, 1.84],
          [-1, 1.84],
        ],
        0.001,
        belakangSahaja,
      ),
      { isi: "celah" },
    );

  lampuDepan(k, t, r, halus);
  mukaBelakang(k, r, halus);
  lampuBelakang(k, r, halus);
  for (const g of r.gril) {
    k.lapis(poligon("muka", g.muka, 0.014, depanSahaja), { isi: "celah", jalur: [0.014, "kilat"], lekuk: 0.022 });
    const tepi = g.muka.filter(([x]) => x > 0);
    const lebar = lengkung(tepi.map(([x, y]): P2 => [y, x]));
    for (const y of halus ? g.bilah : g.bilah.filter((_, i) => i % 2 === 0))
      bilah(k, t, y, lebar(y) - 0.008, g.tinggi, 0.008, g.bahan, halus ? 8 : 4);
  }
  if (r.kabus) {
    const [x, y, j] = r.kabus;
    k.lapis(
      poligon(
        "muka",
        [
          [x - j * 1.7, y - j * 1.35],
          [x - j * 1.3, y + j * 1.35],
          [x + j * 1.8, y + j * 1.45],
          [x + j * 1.6, y - j * 1.35],
        ],
        0.014,
        depanSahaja,
      ),
      { isi: "plastik", jalur: [0.01, "celah"], lekuk: 0.01 },
    );
    k.lapis(bulatan("muka", x, y, j, depanSahaja), { isi: "putih", jalur: [j * 0.22, "krom"], dari: ["plastik"] });
  }
  for (const p of r.pelindung ?? [])
    k.lapis(
      poligon("sisi", p, 0.012, (x) => x > 0.45),
      {
        isi: "plastik",
        jalur: [0.009, "plastik"],
        lekuk: -0.011,
        dari: ["cat", "celah"],
      },
    );
  k.lapis(
    poligon(
      "sisi",
      [
        [-4, 0],
        [4, 0],
        [4, r.kaki],
        [-4, r.kaki],
      ],
      0,
    ),
    { isi: "plastik" },
  );
  // Bampar van kerja dibiarkan tanpa cat, dari lengkung roda hingga ke hujung kereta.
  if (r.bibir === "plastik")
    for (const [y, w, arah] of [
      [0.615, roda[0], 1],
      [0.56, roda[1], -1],
    ] as const)
      k.lapis(
        poligon(
          "sisi",
          [
            [w.z, 0],
            [w.z, y],
            [w.z + arah * 2, y],
            [w.z + arah * 2, 0],
          ],
          0,
        ),
        { isi: "plastik" },
      );

  pemegangPintu(k, t, r, halus);
  const c = cerminKemas(nama, 1, halus ? 4 : 2);
  const pusat = new THREE.Box3().setFromBufferAttribute(c.sarung.attributes.position as THREE.BufferAttribute);
  const tengah = pusat.getCenter(new THREE.Vector3());
  for (const [g, m] of [
    [c.sarung, r.cermin],
    [c.kaca, "cermin"],
  ] as const)
    k.tambah(
      g.translate(-tengah.x, -tengah.y, -tengah.z).scale(0.97, 0.97, 0.97).translate(tengah.x, tengah.y, tengah.z),
      m,
      true,
    );
  const xKaki = u.sisi(tengah.y - 0.04, tengah.z);
  k.tambah(
    kotak(Math.max(0.05, tengah.x - xKaki), 0.03, 0.07, 0.012).translate(
      (tengah.x + xKaki) / 2 - 0.01,
      pusat.min.y + 0.02,
      tengah.z + 0.02,
    ),
    "plastik",
    true,
  );

  // Lantai bawah; di tempat roda ia undur supaya tayar tidak menembusinya.
  const n = halus ? 40 : 20;
  k.jaring(
    t.sampel(n, t.p.bawah).map((a) => {
      const [x, y, z] = t.titik(a, t.p.bawah);
      const dekat = roda.some((w) => Math.abs(z - w.z) < w.r + r.celahRoda + 0.06);
      return [
        [0, y, z],
        [dekat ? Math.min(x, 0.46) : x, y, z],
      ];
    }),
    "bawah",
  );

  if (halus) {
    // Dipotong mengikut jarak dari permukaan belakang, jadi tepinya licin walaupun segi tiga di situ besar.
    const jarakBelakang = (b: readonly number[]) =>
      Math.min(...[t, u].map((x) => (b[1] < x.p.bawah ? 1 : Math.abs(b[2] - x.muka(b[0], b[1], -1)))));
    const atas = r.butAtas ? t.tinggi(0, r.butAtas[0][1]) : u.tinggi(0, u.p.belakang[u.p.belakang.length - 1][1]);
    // Dua milimeter pertama kekal pada badan sebagai getah di sekeliling bukaan.
    const garis = poligon("muka", r.but, 0.03);
    k.tandaBut({
      ...garis,
      nilai: (b) => Math.max(garis.nilai(b) + 0.002, jarakBelakang(b) - 0.08, b[1] - atas + 0.02),
    });
    if (r.butAtas) {
      const dek = poligon("atas", r.butAtas, 0.02);
      k.tandaBut({ ...dek, nilai: (b) => Math.max(dek.nilai(b) + 0.002, atas - 0.16 - b[1], b[1] - atas - 0.05) });
    }
  }
  k.pantul();
  tunggal(k, t, u, r, halus);
  return k;
}

/** Pemegang pintu: lekuk untuk jari dan bar yang berasingan daripadanya. */
function pemegangPintu(k: Kepingan, t: Tindan, r: RekaKereta, halus: boolean) {
  r.pemegang.forEach(([z, y], i) => {
    const pintu = i === 0;
    if (halus)
      k.lapis(
        poligon(
          "sisi",
          [
            [z - 0.055, y - 0.024],
            [z + 0.055, y - 0.024],
            [z + 0.055, y + 0.02],
            [z - 0.055, y + 0.02],
          ],
          0.02,
          (x) => x > 0.45,
        ),
        { jalur: [0.014, "cat"], lekuk: 0.011 },
      );
    const x = t.sisi(y, z);
    const [nx, ny, nz] = t.normal(x, y, z);
    k.tambah(
      (halus ? kotak(0.021, 0.031, 0.19, 0.009) : new THREE.BoxGeometry(0.02, 0.03, 0.18))
        .rotateZ(Math.asin(ny))
        .rotateY(-Math.atan2(nz, nx))
        .translate(x + 0.02, y, z),
      r.cermin === "cat" ? "cat" : "plastik",
      pintu,
    );
    if (halus)
      for (const dz of [-0.08, 0.08])
        k.tambah(new THREE.BoxGeometry(0.03, 0.016, 0.02).translate(x + 0.005, y, z + dz), "plastik", pintu);
  });
}

/** Bahagian di garis tengah atau yang tidak setangkup. */
function tunggal(k: Kepingan, t: Tindan, u: Tindan, r: RekaKereta, halus: boolean) {
  const z = t.muka(0, r.lencana, 1);
  k.tambah(
    new THREE.CylinderGeometry(0.043, 0.046, 0.012, halus ? 24 : 10)
      .rotateX(Math.PI / 2)
      .scale(1.25, 0.82, 1)
      .translate(0, r.lencana, z + 0.002),
    "krom",
  );
  k.tambah(
    new THREE.CircleGeometry(0.034, halus ? 24 : 10).scale(1.25, 0.8, 1).translate(0, r.lencana, z + 0.0088),
    "kilat",
  );
  if (!halus) return;
  // Pengelap cermin depan.
  for (const [x0, x1] of [
    [0.1, 0.56],
    [-0.5, 0.02],
  ]) {
    const y = r.cerminDepan[0][1] + 0.012;
    const titik = [0, 0.5, 1].map((s) => {
      const x = x0 + (x1 - x0) * s;
      const yy = y + 0.02 * s;
      return new THREE.Vector3(x, yy, u.muka(x, yy, 1) + 0.012);
    });
    k.tambah(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(titik), 8, 0.0065, 5), "getah");
  }
  // Brek ketiga dan antena sirip di belakang bumbung.
  const zBumbung = u.p.belakang[u.p.belakang.length - 1][1];
  const zAntena = zBumbung + 0.2;
  k.tambah(
    new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2)
      .scale(0.021, 0.052, 0.062)
      // Sirip yang condong ke belakang.
      .applyMatrix4(new THREE.Matrix4().set(1, 0, 0, 0, 0, 1, 0, 0, 0, -1.15, 1, 0, 0, 0, 0, 1))
      .translate(0, u.tinggi(0, zAntena) - 0.006, zAntena),
    "kilat",
  );
  k.tambah(
    new THREE.CylinderGeometry(0.026, 0.026, 0.3, 14, 1, true)
      .rotateX(Math.PI / 2)
      .translate(-0.47, t.p.bawah - 0.018, t.muka(0.47, t.p.bawah + 0.02, -1) + 0.15),
    "krom",
  );
  if (r.belakang.platX) {
    const [x, [lebar, bawah, atas]] = [r.belakang.platX, r.belakang.plat];
    const [x0, x1] = [x - lebar + 0.03, x + lebar - 0.03];
    k.lapis(
      poligon(
        "muka",
        [
          [x0, bawah],
          [x1, bawah],
          [x1, atas],
          [x0, atas],
        ],
        0.022,
        belakangSahaja,
      ),
      { jalur: [0.016, "cat"], lekuk: 0.014 },
    );
  }
  // Penutup minyak di sebelah kiri sahaja, tempat muncung pam dipasang.
  const [zm, ym] = r.minyak;
  k.celah(
    poligon(
      "sisi",
      [
        [zm - 0.075, ym - 0.07],
        [zm + 0.075, ym - 0.07],
        [zm + 0.075, ym + 0.07],
        [zm - 0.075, ym + 0.07],
      ],
      0.03,
      (x) => x > 0.4,
    ),
    0.004,
  );
}

/** Roda kiri dengan pusat pada asal; x positif ialah muka luarnya. */
function rodaKereta(r: number, lebar: number, { rim }: RekaKereta, halus: boolean): Kepingan {
  const k = new Kepingan(0.001);
  const ruas = halus ? 32 : 16;
  /** Lathe berputar pada paksi y; paksi roda ialah x. */
  const putar = (garis: P2[], m: string) =>
    k.tambah(
      new THREE.LatheGeometry(
        garis.map(([j, x]) => new THREE.Vector2(j, x)),
        ruas,
      ).applyMatrix4(new THREE.Matrix4().set(0, 1, 0, 0, 1, 0, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1)),
      m,
    );
  const luar = lebar / 2;
  const jr = r * (rim.keluli ? 0.62 : 0.68);
  const alur: P2[] = halus
    ? [-0.32, 0.32].flatMap((s): P2[] => {
        const x = luar * s;
        return [
          [r, x - 0.006],
          [r - 0.007, x - 0.004],
          [r - 0.007, x + 0.004],
          [r, x + 0.006],
        ];
      })
    : [];
  putar(
    [
      [jr - 0.01, -luar + 0.012],
      [r * 0.86, -luar],
      [r * 0.965, -luar + 0.008],
      [r, -luar + 0.024],
      ...alur,
      [r, luar - 0.024],
      [r * 0.965, luar - 0.008],
      [r * 0.86, luar],
      [jr + 0.008, luar - 0.008],
      [jr - 0.002, luar - 0.016],
    ],
    "tayar",
  );
  putar(
    [
      [jr - 0.002, luar - 0.018],
      [jr + 0.004, luar - 0.01],
      [jr - 0.004, luar - 0.006],
      [jr - 0.014, luar - 0.014],
      [jr - 0.02, luar - 0.045],
    ],
    "rim",
  );
  putar(
    [
      [jr - 0.02, luar - 0.045],
      [jr - 0.03, -luar + 0.02],
      [0, -luar + 0.02],
    ],
    "rimGelap",
  );
  if (rim.keluli) {
    // Rim keluli van kerja: piring bertingkat dengan lubang angin dan penutup hab.
    putar(
      [
        [jr - 0.016, luar - 0.03],
        [jr * 0.84, luar - 0.052],
        [jr * 0.7, luar - 0.03],
        [jr * 0.5, luar - 0.022],
        [jr * 0.42, luar - 0.04],
        [jr * 0.36, luar - 0.018],
        [jr * 0.3, luar - 0.008],
        [0, luar - 0.006],
      ],
      "rim",
    );
    for (let i = 0; i < rim.bilang; i++) {
      const a = (i / rim.bilang) * Math.PI * 2;
      k.tambah(
        new THREE.CircleGeometry(jr * 0.075, halus ? 12 : 6)
          .scale(1.5, 1, 1)
          .rotateY(Math.PI / 2)
          .rotateZ(0.5)
          .translate(luar - 0.0365, jr * 0.775, 0)
          .rotateX(a),
        "celah",
      );
    }
  } else {
    if (halus) {
      putar(
        [
          [jr * 0.8, luar - 0.078],
          [jr * 0.79, luar - 0.07],
          [jr * 0.3, luar - 0.07],
        ],
        "cakera",
      );
      k.tambah(kotak(0.05, jr * 0.5, jr * 0.34, 0.012).translate(luar - 0.075, jr * 0.3, -jr * 0.62), "angkup");
    }
    const jejari = (sudut: number, serong: number) => {
      const langkah = halus ? 3 : 1;
      const baris = Array.from({ length: langkah + 1 }, (_, i) => {
        const s = i / langkah;
        const rho = jr * 0.2 + (jr * 0.8 - 0.012) * s;
        const w = jr * (rim.cabang ? 0.15 - 0.045 * s : 0.15 - 0.02 * s);
        const x = luar - 0.02 - 0.016 * Math.sin(Math.PI * Math.min(1, s * 1.1)) + 0.006 * s;
        const geser = serong * jr * (0.03 + 0.19 * s);
        const tebal = 0.03;
        return [
          [x - tebal, rho, geser + w * 0.9],
          [x - 0.005, rho, geser + w],
          [x, rho, geser + w * 0.62],
          [x, rho, geser - w * 0.62],
          [x - 0.005, rho, geser - w],
          [x - tebal, rho, geser - w * 0.9],
        ].map(([px, py, pz]): [number, number, number] => [
          px,
          py * Math.cos(sudut) - pz * Math.sin(sudut),
          py * Math.sin(sudut) + pz * Math.cos(sudut),
        ]);
      });
      k.jaring(baris, "rim");
    };
    for (let i = 0; i < rim.bilang; i++) {
      const a = (i / rim.bilang) * Math.PI * 2;
      if (rim.cabang) {
        jejari(a, 1);
        jejari(a, -1);
      } else jejari(a, 0);
    }
    putar(
      [
        [jr * 0.27, luar - 0.05],
        [jr * 0.27, luar - 0.022],
        [jr * 0.24, luar - 0.016],
        [jr * 0.14, luar - 0.016],
        [jr * 0.13, luar - 0.01],
        [0, luar - 0.008],
      ],
      "rim",
    );
    if (halus)
      for (let i = 0; i < 5; i++)
        k.tambah(
          new THREE.CylinderGeometry(0.0075, 0.0075, 0.008, 6)
            .rotateZ(Math.PI / 2)
            .translate(luar - 0.014, jr * 0.195, 0)
            .rotateX(((i + 0.5) / 5) * Math.PI * 2),
          "rimGelap",
        );
  }
  return k;
}

/** Nama bahagian sama seperti model GLB; `~1` ialah versi ringan. */
export function lukisKereta(nama: NamaKereta, roda: readonly Roda[]): Record<string, THREE.BufferGeometry> {
  const r = REKA_KERETA[nama];
  const hasil: Record<string, THREE.BufferGeometry> = {};
  for (const halus of [true, false]) {
    const akhir = halus ? "" : "~1";
    const k = badanKereta(nama, roda, halus);
    hasil[`badan${akhir}`] = k.geometri(uv);
    for (const [i, n] of ["depan", "belakang"].entries()) {
      const w = rodaKereta(roda[i].r, 0.19, r, halus);
      hasil[`roda-${n}-kiri${akhir}`] = w.geometri(uv);
      const kanan = w.geometri(uv);
      const { position: p, normal } = kanan.attributes;
      // Separuh pusingan pada paksi tegak: muka luar menghala ke kanan tanpa menterbalikkan segi tiga.
      for (let j = 0; j < p.count; j++) {
        p.setXYZ(j, -p.getX(j), p.getY(j), -p.getZ(j));
        normal.setXYZ(j, -normal.getX(j), normal.getY(j), -normal.getZ(j));
      }
      kanan.computeBoundingBox();
      kanan.computeBoundingSphere();
      hasil[`roda-${n}-kanan${akhir}`] = kanan;
    }
  }
  return hasil;
}

/** Nilai terbesar paksi pertama pada aras `y` bagi sempadan poligon [a, y]. */
const tepiPada = (titik: readonly P2[], y: number) =>
  Math.max(
    ...titik.flatMap((a, i) => {
      const b = titik[(i + 1) % titik.length];
      if ((a[1] - y) * (b[1] - y) > 0 || a[1] === b[1]) return [];
      return [a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1])];
    }),
  );

/** Tiang depan dari bawah ke atas: [y, tepi cermin depan x, z, tepi tingkap x, z]. */
function tiangDepan(r: RekaKereta, u: Tindan) {
  const aras = r.cerminDepan.map((p) => p[1]);
  const [y0, y1] = [Math.min(...aras), Math.max(...aras)];
  return [0.04, 0.24, 0.44, 0.64, 0.82, 0.95].map((k) => {
    const y = y0 + (y1 - y0) * k;
    // Lapisan tiang turut menutup jalur hitam di tepi cermin.
    const x = tepiPada(r.cerminDepan, y) - 0.026;
    const z = u.muka(x, y, 1);
    // Penjuru tingkap yang bulat di bawah bumbung tidak melebarkan lapisan tiang.
    const zt = Math.max(tepiPada(r.tingkap[0], y), z - 0.16);
    return [y, x, z, u.sisi(y, zt), zt];
  });
}

/** Ukuran yang dipakai oleh permainan: plat nombor, lampu dan engsel pintu terletak tepat pada permukaannya. */
export function ukuranKereta(nama: NamaKereta) {
  const r: RekaKereta = REKA_KERETA[nama];
  const t = new Tindan(r.badan);
  const u = new Tindan(r.rumah);
  const bulat = (v: number) => Number(v.toFixed(4));
  const platDepan = (r.gril[0].muka[0][1] + Math.max(...r.gril[1].muka.map((p) => p[1]))) / 2;
  // Muka badan condong, jadi plat diletakkan di hadapan titik yang paling menonjol di belakangnya.
  const { platX } = r.belakang;
  const platZ = (y: number, arah: 1 | -1, x = 0) => {
    const z = [-0.055, 0, 0.055].map((d) => arah * t.muka(x, y + d, arah));
    return bulat(arah * (Math.max(...z) + (arah > 0 ? 0.006 : -0.009)));
  };
  const platBelakang = (r.belakang.plat[1] + r.belakang.plat[2]) / 2;
  const [mx, my] = r.lampu.mentol[0];
  const ekor = r.ekor.muka.filter((p) => p[0] < 1);
  const ey = ekor.reduce((a, p) => a + p[1], 0) / ekor.length;
  const ex = Math.min(...ekor.map((p) => p[0])) + (nama === "van" ? 0.04 : 0.12);
  const pintu = r.pintu[0].map((p) => p[0]);
  const lebar = Math.max(...r.badan.lebar.map((p) => p[1]));
  return {
    kotak: [-lebar, 0, t.muka(0, 0.47, -1), lebar, u.tinggi(0, u.p.pusat), t.muka(0, 0.47, 1)].map(bulat),
    plat: [
      { y: bulat(platDepan), z: platZ(platDepan, 1) },
      { y: bulat(platBelakang), z: platZ(platBelakang, -1, platX && platX - 0.25), ...(platX && { x: platX }) },
    ],
    lampu: {
      depan: { x: mx, y: my, z: bulat(t.muka(mx, my, 1)) },
      belakang: { x: bulat(ex), y: bulat(ey), z: bulat(t.muka(ex, ey, -1)) },
    },
    pintu: { z: bulat(Math.max(...pintu)), belakang: bulat(Math.min(...pintu)) },
    tiang: tiangDepan(r, u).map((t) => t.map(bulat)),
  };
}
