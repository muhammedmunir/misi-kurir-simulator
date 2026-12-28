// Topeng warna bagi penampilan kurier (Pelan 027): bahagian mana kulit, rambut, kain tudung, dan mata yang kekal asal.
// Semua muka Rocketbox berkongsi susunan UV, jadi kedudukan di bawah berlaku bagi setiap kepala.
import { mkdirSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import * as T from "three";

const N = 1024;
const RB = "assets-src/r1/rocketbox/semua/";
const lin = (c) => (c / 255) ** 2.2;
const srgb = (c) => Math.round(255 * Math.min(1, Math.max(0, c)) ** (1 / 2.2));
const gred = (x, a, b) => T.MathUtils.smoothstep(x, a, b);
const lum = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const mentah = async (d, n = N) => await sharp(d).resize(n, n).removeAlpha().raw().toBuffer();

/** Purata kulit pipi: di bawah mata, jauh dari mulut. */
function pipi(d) {
  const s = [0, 0, 0];
  let n = 0;
  for (let y = 370; y < 420; y++)
    for (const [a, b] of [
      [395, 440],
      [575, 620],
    ])
      for (let x = a; x < b; x++, n++) for (let c = 0; c < 3; c++) s[c] += lin(d[(y * N + x) * 3 + c]);
  return s.map((v) => v / n);
}

async function gambarSumber(fail) {
  const { bacaGlb } = await import("./rangka.mjs");
  const { g, imej } = bacaGlb(`${RB}${fail}.mid.glb`);
  return imej(g.images.findIndex((i) => /head_color/.test(i.name)));
}

/** Rantai leher dan tatu yang dilukis pada tekstur `Female_Adult_12` diganti dengan kulit leher kepala lain. */
async function buangRantai(d) {
  const lain = await mentah(await gambarSumber("Female_Adult_01"));
  const [p, q] = [pipi(d), pipi(lain)];
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const k = (y * N + x) * 3;
      const leher =
        gred(y, 575, 605) *
        (1 - gred(y, 745, 765)) *
        (1 - gred(y, 625 + 90 * gred(x, 0, 200), 640 + 90 * gred(x, 0, 200)) * (x < 130 ? 1 : 0));
      const tatu = 1 - gred(Math.hypot((x - 200) / 32, (y - 425) / 52), 0.8, 1.1);
      const w = Math.max(y > 700 && (x < 260 || x / N > 0.5 + (0.85 - y / N) * 0.8) ? 0 : leher, tatu);
      if (w > 0)
        for (let c = 0; c < 3; c++) d[k + c] = srgb(lin(d[k + c]) * (1 - w) + ((lin(lain[k + c]) * p[c]) / q[c]) * w);
    }
}

/** Rambut perang hampir sewarna kulit, jadi garis rambut `Female_Adult_01` dilukis dengan tangan. */
async function garisRambut() {
  const kiri = [
    [0, 500],
    [150, 470],
    [213, 440],
    [213, 330],
    [240, 308],
    [298, 315],
    [318, 250],
    [350, 185],
    [430, 135],
    [512, 118],
  ];
  const titik = [
    ...kiri,
    ...kiri
      .slice(0, -1)
      .reverse()
      .map(([x, y]) => [N - x, y]),
    [N, 0],
    [0, 0],
  ];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${N}" height="${N}"><rect width="100%" height="100%"/><polygon fill="#fff" points="${titik.join(" ")}"/></svg>`;
  return sharp(Buffer.from(svg)).blur(9).extractChannel(0).raw().toBuffer();
}

/** Gambar kepala dengan iris perang, topengnya, dan purata warna yang dibahagi keluar oleh shader. */
export async function warnaKepala(nama, sumber) {
  const d = await mentah(sumber);
  if (nama === "p-poni") await buangRantai(d);
  const p = pipi(d);
  const lp = lum(...p);
  const tudung = nama === "p-tudung";
  const cerah = nama === "l-pacak";
  const garis = nama === "p-ekor" ? await garisRambut() : null;
  const topeng = Buffer.alloc(N * N * 3);
  let jumlah = 0;
  let bil = 0;
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const k = (y * N + x) * 3;
      const [R, G, B] = [lin(d[k]), lin(d[k + 1]), lin(d[k + 2])];
      const l = lum(R, G, B);
      const r = l / lp;
      const merah = R / (R + G + B + 1e-4);
      const [u, v] = [x / N, y / N];
      const mata = Math.hypot(u - 0.262, v - 0.932);
      const asli =
        v > 0.59 &&
        u < 0.36 &&
        (mata < 0.075 || (u < 0.17 && v > 0.63 && (merah > 0.5 || !tudung)) || (merah > 0.66 && u < 0.26));
      let [kain, rambut] = [0, 0];
      if (asli) {
        const iris = (1 - gred(mata, 0.019, 0.024)) * l ** 0.8 * 2.2;
        const w = 1 - gred(mata, 0.019, 0.024);
        for (const [c, asal, perang] of [
          [0, R, 0.3],
          [1, G, 0.13],
          [2, B, 0.055],
        ])
          d[k + c] = srgb((mata < 0.085 ? 0.82 : 1) * asal * (1 - w) + perang * iris * w);
      } else if (tudung) {
        kain = Math.max(
          gred(Math.hypot((u - 0.5) / 0.293, (v - 0.293) / 0.322), 0.95, 1.05),
          1 - gred(merah, 0.37, 0.41),
        );
        // Latar hitam di antara pulau UV meresap ke lipatan kain sebagai garis gelap.
        if (kain > 0.9 && l < 0.03) d.fill(200, k, k + 3);
        jumlah += kain > 0.9 && l > 0.1 ? l : 0;
        bil += kain > 0.9 && l > 0.1 ? 1 : 0;
      } else {
        // Rambut: gelap dan di luar bujur muka. Kening kekal sebagai kulit gelap.
        let luar = gred(Math.hypot((x - 512) / 205, (y - 330) / 215), 0.72, 1);
        if (nama === "p-poni" && y < 280) luar = 1; // Rambut menutup dahi
        rambut = (1 - gred(r, cerah ? 0.34 : 0.18, cerah ? 0.7 : 0.42)) * luar;
        if (garis && y > 640 && u > 0.5 + (0.85 - v) * 0.8) rambut = 1; // Ikatan ekor kuda
        // Bayang dagu dan leher ialah kulit.
        const leher =
          gred(y, 425, 455) *
          (1 - gred(Math.abs(x - 512), 190, 235)) *
          (1 - gred(y, 770, 800)) *
          gred(r, 0.03, 0.07) *
          gred(merah, 0.34, 0.38);
        rambut *= 1 - leher;
        if (garis && y < 640) rambut = garis[y * N + x] / 255;
        if (rambut > 0.6 && l > 0.0005) {
          jumlah += l;
          bil++;
        }
      }
      topeng[k] = 255 * kain;
      topeng[k + 1] = 255 * rambut;
      topeng[k + 2] = asli ? 255 : 0;
    }
  const mentahan = { raw: { width: N, height: N, channels: 3 } };
  return {
    gambar: sharp(d, mentahan),
    topeng: sharp(await sharp(topeng, mentahan).blur(0.8).raw().toBuffer(), mentahan).resize(512, 512),
    kulit: p.map((v) => +v.toFixed(4)),
    rambut: +(jumlah / Math.max(bil, 1)).toFixed(4),
  };
}

const JANGGUT = { misai: "Male_Adult_19", goti: "Male_Adult_17", penuh: "Male_Adult_19", sisi: "Male_Adult_15" };
/** Petak muka yang dipotong bagi setiap janggut; `PETAK_JANGGUT` dalam `rupa-kurier.ts` mesti sama. */
const PETAK = { x: 272, y: 292, l: 480, t: 360 };

/** Satu atlas 2 × 2: R alfa, G kecerahan helaian. */
export async function atlasJanggut(laluan) {
  const { x: X, y: Y, l: L, t: H } = PETAK;
  const o = Buffer.alloc(L * 2 * H * 2 * 3);
  for (const [i, [n, fail]] of Object.entries(JANGGUT).entries()) {
    const d = await mentah(await gambarSumber(fail));
    const lp = lum(...pipi(d));
    for (let y = Y; y < Y + H; y++)
      for (let x = X; x < X + L; x++) {
        const k = (y * N + x) * 3;
        const r = lum(lin(d[k]), lin(d[k + 1]), lin(d[k + 2])) / lp;
        const tepi = Math.abs(x - 512);
        let a = 1 - gred(r, 0.14, n === "sisi" ? 0.42 : 0.5);
        a *= gred(Math.hypot((x - 512) / 62, (y - 418) / 17), 0.85, 1.25);
        a *= Math.max(
          gred(tepi, 120, 150) * gred(y, 300, 330),
          gred(y, 368, 380) * gred(Math.hypot((x - 512) / 42, (y - 358) / 22), 0.9, 1.2),
        );
        a *= gred(x, 280, 310) * (1 - gred(x, 715, 745));
        a *= 1 - gred(y, n === "penuh" ? 590 : 540, n === "penuh" ? 640 : 575);
        if (n === "goti") a *= 1 - gred(Math.hypot((x - 512) / 105, (y - 480) / 112), 0.9, 1.1);
        if (n === "misai") a *= (1 - gred(tepi, 66, 92)) * (1 - gred(y, 404 + tepi * 0.22, 414 + tepi * 0.3));
        const q = ((y - Y + (i >> 1) * H) * L * 2 + x - X + (i % 2) * L) * 3;
        o[q] = 255 * a;
        o[q + 1] = Math.min(255, 510 * r);
      }
  }
  const b = await sharp(o, { raw: { width: L * 2, height: H * 2, channels: 3 } })
    .webp({ quality: 86 })
    .toBuffer();
  writeFileSync(laluan, b);
  return b.length;
}

/** Isi segi tiga dalam ruang UV dengan nilai yang diinterpolasi antara bucu. */
function raster(peta, n, uv, nilai) {
  const [a, b, c] = uv;
  const luas = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
  if (Math.abs(luas) < 1e-9) return;
  const [x0, x1] = [Math.min(a[0], b[0], c[0]), Math.max(a[0], b[0], c[0])].map((v) => Math.round(v));
  const [y0, y1] = [Math.min(a[1], b[1], c[1]), Math.max(a[1], b[1], c[1])].map((v) => Math.round(v));
  // Dua piksel lebih lebar supaya penapisan tekstur tidak mengambil luar pulau UV.
  for (let y = Math.max(0, y0 - 2); y <= Math.min(n - 1, y1 + 2); y++)
    for (let x = Math.max(0, x0 - 2); x <= Math.min(n - 1, x1 + 2); x++) {
      const u = ((b[0] - x) * (c[1] - y) - (c[0] - x) * (b[1] - y)) / luas;
      const v = ((c[0] - x) * (a[1] - y) - (a[0] - x) * (c[1] - y)) / luas;
      const w = 1 - u - v;
      const jauh = Math.min(u, v, w) * Math.sqrt(Math.abs(luas));
      if (jauh < -2) continue;
      const q = (y * n + x) * nilai[0].length;
      for (let k = 0; k < nilai[0].length; k++)
        peta[q + k] = Math.max(peta[q + k], u * nilai[0][k] + v * nilai[1][k] + w * nilai[2][k]);
    }
}

/** R: kulit. G: bahagian lengan yang ditutup lengan dalam apabila bertudung. */
export async function topengBadan({ ke, nama, P, UV, J, W, I }, siku, gambar, jantina, laluan) {
  mkdirSync("public/aset/kepala", { recursive: true });
  const n = N;
  const d = await mentah(gambar, n);
  const bucu = P.length / 3;
  const kulit = new Float32Array(bucu);
  const lengan = new Float32Array(bucu);
  const v = new T.Vector3();
  for (let i = 0; i < bucu; i++) {
    let utama = 0;
    for (let k = 0; k < 4; k++) {
      const s = nama[J[i * 4 + k]];
      if (/^(wrist|elbow|jari)/.test(s)) kulit[i] += W[i * 4 + k];
      if (W[i * 4 + k] > W[i * 4 + utama]) utama = k;
    }
    const s = nama[J[i * 4 + utama]];
    // Baju wanita terbuka di dada, jadi kulit di atas pinggang turut dikira. Jean tidak disentuh.
    if (jantina === "p" && !/^(pelvis|hip|knee|ankle|toe)/.test(s)) kulit[i] = 1;
    if (!/^(wrist|elbow|jari|shoulder)/.test(s)) continue;
    v.fromArray(P, i * 3).applyMatrix4(ke(i));
    const [e, w] = siku[v.x > 0 === siku[0][0].x > 0 ? 0 : 1];
    const arah = w.clone().sub(e);
    const t = v.sub(e).dot(arah) / arah.lengthSq();
    // 0.5 pada garis manset, 1.5 cm sebelum pergelangan.
    lengan[i] = T.MathUtils.clamp(0.5 + ((1 - 0.015 / arah.length() - t) * arah.length()) / 0.08, 0, 1);
  }
  const peta = new Float32Array(n * n * 2);
  for (let i = 0; i < I.length; i += 3) {
    const t = [I[i], I[i + 1], I[i + 2]];
    raster(
      peta,
      n,
      t.map((q) => [UV[q * 2] * n - 0.5, UV[q * 2 + 1] * n - 0.5]),
      t.map((q) => [kulit[q], lengan[q]]),
    );
  }
  const o = Buffer.alloc(n * n * 3);
  const s = [0, 0, 0];
  let bil = 0;
  for (let q = 0; q < n * n; q++) {
    const [R, G, B] = [lin(d[q * 3]), lin(d[q * 3 + 1]), lin(d[q * 3 + 2])];
    const w =
      gred(peta[q * 2], 0.25, 0.5) *
      gred(R / (R + G + B + 1e-4), 0.385, 0.43) *
      gred(R, 0.02, 0.07) *
      gred(G / (B + 1e-4), 1.05, 1.3); // Kain merah jambu bukan kulit
    o[q * 3] = 255 * w;
    o[q * 3 + 1] = 255 * gred(peta[q * 2 + 1], 0.47, 0.53);
    if (w > 0.95 && R > 0.15) {
      for (const [c, x] of [R, G, B].entries()) s[c] += x;
      bil++;
    }
  }
  const b = await sharp(o, { raw: { width: n, height: n, channels: 3 } })
    .resize(512, 512)
    .webp({ quality: 88 })
    .toBuffer();
  writeFileSync(`${laluan}.webp`, b);
  console.log(laluan, "kulit", s.map((x) => +(x / bil).toFixed(4)).join(", "), `${(b.length / 1024).toFixed(0)} KB`);
  return b.length + (jantina === "l" ? await atlasJanggut("public/aset/kepala/janggut.webp") : 0);
}
