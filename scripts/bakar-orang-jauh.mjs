// Bakar orang awam menjadi satu jaring seorang untuk jarak jauh: warna pada bucu, tanpa tekstur dan tanpa mimik.
// node scripts/bakar-orang-jauh.mjs   (tulis public/aset/orang-jauh/semua.glb)
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
import sharp from "sharp";
import * as THREE from "three";

const DARI = "public/aset/orang/";
const KE = "public/aset/orang-jauh/";
/** Bilangan segi tiga yang disasarkan bagi setiap bahagian. */
const SASAR = { badan: 900, kepala: 320, rambut: 320 };
const JENIS = {
  5120: Int8Array,
  5121: Uint8Array,
  5122: Int16Array,
  5123: Uint16Array,
  5125: Uint32Array,
  5126: Float32Array,
};
const LEBAR = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
await MeshoptDecoder.ready;
await MeshoptEncoder.ready;
await MeshoptSimplifier.ready;

function bacaGlb(laluan) {
  const b = readFileSync(laluan);
  const n = b.readUInt32LE(12);
  const j = JSON.parse(b.subarray(20, 20 + n).toString());
  const bin = b.subarray(28 + n);
  const pandangan = new Map();
  const lihat = (i) => {
    if (pandangan.has(i)) return pandangan.get(i);
    const v = j.bufferViews[i];
    const m = v.extensions?.EXT_meshopt_compression;
    let hasil;
    if (m) {
      hasil = new Uint8Array(m.count * m.byteStride);
      const punca = bin.subarray(m.byteOffset ?? 0, (m.byteOffset ?? 0) + m.byteLength);
      MeshoptDecoder.decodeGltfBuffer(hasil, m.count, m.byteStride, punca, m.mode, m.filter);
    } else hasil = Uint8Array.from(bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength));
    const isi = { hasil, langkah: m?.byteStride ?? v.byteStride };
    pandangan.set(i, isi);
    return isi;
  };
  const akses = (i) => {
    const a = j.accessors[i];
    const { hasil, langkah } = lihat(a.bufferView);
    const T = JENIS[a.componentType];
    const lebar = LEBAR[a.type];
    const jarak = (langkah ?? lebar * T.BYTES_PER_ELEMENT) / T.BYTES_PER_ELEMENT;
    const semua = new T(hasil.buffer, a.byteOffset ?? 0);
    const skala = a.normalized ? 1 / { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 }[a.componentType] : 1;
    const keluar = new Float64Array(a.count * lebar);
    for (let k = 0; k < a.count; k++)
      for (let c = 0; c < lebar; c++) keluar[k * lebar + c] = Math.max(-1e9, semua[k * jarak + c] * skala);
    return keluar;
  };
  const gambar = (bahan) => {
    const t = j.textures[j.materials[bahan].pbrMetallicRoughness.baseColorTexture.index];
    const { bufferView } = j.images[t.extensions?.EXT_texture_webp?.source ?? t.source];
    return Buffer.from(lihat(bufferView).hasil);
  };
  return { j, akses, gambar };
}

const linear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

/** Jari ikut tangan, jari kaki ikut buku lali, muka ikut kepala; batang badan hampir tidak membengkok. */
const anggotaBadan = (tulang) =>
  tulang
    .replace(/^jari.*?(-?1)$/, "wrist$1")
    .replace(/^toe/, "ankle")
    .replace(/^(neck|eye).*/, "head")
    .replace(/^(spine|clavicle).*/, "spine");

/** Kulit di bawah kain tidak kelihatan, tetapi menembusinya selepas jaring diringkaskan. */
function buangTerlindung(senarai) {
  let [atas, bawah] = [Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY];
  const julat = [0, 1, 2].map((c) => {
    [atas, bawah] = [Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY];
    for (const { pos } of senarai)
      for (let q = c; q < pos.length; q += 3) [atas, bawah] = [Math.max(atas, pos[q]), Math.min(bawah, pos[q])];
    return atas - bawah;
  });
  const meter = Math.max(...julat) / 1.7;
  const [HAD, SEL] = [0.035 * meter, 0.05 * meter];
  const petak = new Map();
  const nombor = (p) => p.toArray().map((x) => Math.floor(x / SEL));
  const segi = (pos, idx, t) =>
    new THREE.Triangle(...[0, 1, 2].map((c) => new THREE.Vector3().fromArray(pos, idx[t + c] * 3)));
  const pejal = senarai.filter((b) => !b.rambut);
  for (const { pos, idx } of pejal)
    for (let t = 0; t < idx.length; t += 3) {
      const tiga = segi(pos, idx, t);
      const kotak = new THREE.Box3().setFromPoints([tiga.a, tiga.b, tiga.c]);
      const [a, b] = [nombor(kotak.min), nombor(kotak.max)];
      for (let x = a[0]; x <= b[0]; x++)
        for (let y = a[1]; y <= b[1]; y++)
          for (let z = a[2]; z <= b[2]; z++)
            petak.set(`${x},${y},${z}`, [...(petak.get(`${x},${y},${z}`) ?? []), tiga]);
    }
  const sinar = new THREE.Ray();
  const kena = new THREE.Vector3();
  for (const { pos, idx, simpan } of pejal) {
    const baki = [];
    for (let t = 0; t < idx.length; t += 3) {
      const tiga = segi(pos, idx, t);
      tiga.getNormal(sinar.direction);
      tiga.getMidpoint(sinar.origin).addScaledVector(sinar.direction, 0.001 * meter);
      const calon = new Set(
        [0, 0.5, 1].flatMap((d) => petak.get(nombor(sinar.at(HAD * d, new THREE.Vector3())).join()) ?? []),
      );
      const terlindung = [...calon].some(
        (o) => sinar.intersectTriangle(o.c, o.b, o.a, true, kena) && kena.distanceTo(sinar.origin) < HAD,
      );
      if (!terlindung) baki.push(...idx.subarray(t, t + 3));
    }
    simpan(Uint32Array.from(baki));
  }
}

async function bakar(nama) {
  const { j, akses, gambar } = bacaGlb(`${DARI}${nama}.glb`);
  const nod = j.nodes.filter((n) => n.mesh !== undefined);
  const jenis = (n) => j.materials[j.meshes[n.mesh].primitives[0].material].name;
  // Semua bahagian ditulis dalam ruang simpanan badan, supaya satu rangka cukup.
  const badan = nod.find((n) => jenis(n) === "badan");
  const songsang = (kulit) => new THREE.Matrix4().fromArray(akses(j.skins[kulit].inverseBindMatrices), 0);
  const sendi = j.skins[badan.skin].joints;
  const keluar = { p: [], n: [], c: [], s: [], w: [], i: [] };
  const bahagian = [];
  for (const n of nod) {
    const prim = j.meshes[n.mesh].primitives[0];
    const a = prim.attributes;
    const uv = akses(a.TEXCOORD_0);
    const ks = j.materials[prim.material].pbrMetallicRoughness.baseColorTexture.extensions?.KHR_texture_transform;
    const [P, N, S, W] = [a.POSITION, a.NORMAL, a.JOINTS_0, a.WEIGHTS_0].map(akses);
    const idx = Uint32Array.from(akses(prim.indices));
    const petaSendi = j.skins[n.skin].joints.map((x) => sendi.indexOf(x));
    if (petaSendi.includes(-1)) throw new Error(`${nama}: rangka tidak sepadan`);
    const asas = j.skins[n.skin].joints.indexOf(sendi[0]);
    const tukar = songsang(badan.skin)
      .invert()
      .multiply(new THREE.Matrix4().fromArray(akses(j.skins[n.skin].inverseBindMatrices), asas * 16));
    const bil = P.length / 3;
    const pos = new Float32Array(P.length);
    const v = new THREE.Vector3();
    for (let k = 0; k < bil; k++)
      v.fromArray(P, k * 3)
        .applyMatrix4(tukar)
        .toArray(pos, k * 3);
    bahagian.push({ n, prim, uv, ks, N, S, W, idx, petaSendi, bil, pos, rambut: jenis(n) === "rambut" });
  }
  for (const b of bahagian)
    b.simpan = (i) => {
      b.idx = i;
    };
  buangTerlindung(bahagian);
  for (const { n, prim, uv, ks, N, S, W, idx, petaSendi, bil, pos, rambut } of bahagian) {
    const v = new THREE.Vector3();

    // Warna: setiap segi tiga asal disampel, dan sampelnya diberi kepada bucu baki yang terdekat.
    const { data, info } = await sharp(gambar(prim.material)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const sampel = (s, t) => {
      const [ox, oy] = ks?.offset ?? [0, 0];
      const [kx, ky] = ks?.scale ?? [1, 1];
      const x = Math.min(info.width - 1, Math.max(0, Math.floor((s * kx + ox) * info.width)));
      const y = Math.min(info.height - 1, Math.max(0, Math.floor((t * ky + oy) * info.height)));
      const o = (y * info.width + x) * 4;
      return [data[o], data[o + 1], data[o + 2], data[o + 3]].map((q) => q / 255);
    };
    // Sambungan UV tidak diperlukan lagi: bucu di tempat yang sama dicantum, dan arahnya dipuratakan.
    const wakil = new Map();
    const satu = Uint32Array.from({ length: bil }, (_, k) => {
      const kunci = [0, 1, 2].map((c) => Math.round(pos[k * 3 + c] * 8192)).join();
      if (!wakil.has(kunci)) wakil.set(kunci, k);
      return wakil.get(kunci);
    });
    const Nc = new Float64Array(N.length);
    for (let k = 0; k < bil; k++) for (let c = 0; c < 3; c++) Nc[satu[k] * 3 + c] += N[k * 3 + c];
    for (let k = 0; k < bil; k++) {
      const q = v.fromArray(Nc, k * 3);
      if (q.lengthSq() < 1e-6) q.fromArray(N, k * 3);
      q.normalize().toArray(Nc, k * 3);
    }
    const cantum = Uint32Array.from(idx, (k) => satu[k]);
    // Dalam pose berdiri lutut dan siku lurus, jadi pemudah akan membuang bucunya. Setiap anggota diringkaskan
    // berasingan dengan sempadan dikunci, supaya sendi masih boleh membengkok.
    const anggota = new Map();
    for (let t = 0; t < cantum.length; t += 3) {
      const undi = new Map();
      for (let c = 0; c < 3; c++)
        for (let q = 0; q < 4; q++) {
          const a = anggotaBadan(j.nodes[j.skins[n.skin].joints[S[cantum[t + c] * 4 + q]]].name);
          undi.set(a, (undi.get(a) ?? 0) + W[cantum[t + c] * 4 + q]);
        }
      const a = [...undi].reduce((x, y) => (y[1] > x[1] ? y : x))[0];
      if (!anggota.has(a)) anggota.set(a, []);
      anggota.get(a).push(...cantum.subarray(t, t + 3));
    }
    const nisbah = Math.min(1, SASAR[jenis(n)] / (cantum.length / 3));
    const baki = Uint32Array.from(
      [...anggota.values()].flatMap((a) => {
        const sasar = Math.ceil((a.length / 3) * nisbah) * 3;
        const bendera = anggota.size > 1 ? ["LockBorder"] : [];
        return [...MeshoptSimplifier.simplify(Uint32Array.from(a), pos, 3, sasar, 0.3, bendera)[0]];
      }),
    );
    const guna = [...new Set(baki)];
    // Kepingan yang tidak bersambung (kain, kulit, butang) tidak berkongsi warna.
    const induk = Uint32Array.from({ length: bil }, (_, k) => k);
    const cari = (k) => {
      let q = k;
      while (induk[q] !== q) q = induk[q];
      induk[k] = q;
      return q;
    };
    for (let t = 0; t < cantum.length; t += 3) for (const c of [1, 2]) induk[cari(cantum[t + c])] = cari(cantum[t]);
    const kepingKain = new Map();
    for (const k of guna) kepingKain.set(cari(k), [...(kepingKain.get(cari(k)) ?? []), k]);
    const jumlah = new Map(guna.map((k) => [k, [0, 0, 0, 0, 0]]));
    const skala = Math.max(...pos.map(Math.abs));
    for (let t = 0; t < idx.length; t += 3) {
      const [A, B, C] = idx.subarray(t, t + 3);
      const calon = kepingKain.get(cari(satu[A]));
      if (!calon) continue;
      for (const [x, y] of [
        [0.33, 0.33],
        [0.6, 0.2],
        [0.2, 0.6],
        [0.2, 0.2],
        [0.05, 0.9],
        [0.9, 0.05],
        [0.05, 0.05],
      ]) {
        const z = 1 - x - y;
        const campur = (arr, l) =>
          Array.from({ length: l }, (_, q) => arr[A * l + q] * x + arr[B * l + q] * y + arr[C * l + q] * z);
        const [px, py, pz] = campur(pos, 3);
        const [nx, ny, nz] = campur(N, 3);
        let dekat = -1;
        let had = Number.POSITIVE_INFINITY;
        for (const k of calon) {
          const d = ((pos[k * 3] - px) ** 2 + (pos[k * 3 + 1] - py) ** 2 + (pos[k * 3 + 2] - pz) ** 2) / skala ** 2;
          const arah = 1 - (Nc[k * 3] * nx + Nc[k * 3 + 1] * ny + Nc[k * 3 + 2] * nz);
          const nilai = d + arah * 2e-4;
          if (nilai < had) [had, dekat] = [nilai, k];
        }
        const [r, g, b, alfa] = sampel(...campur(uv, 2));
        const berat = rambut ? alfa : 1;
        const e = jumlah.get(dekat);
        e[0] += linear(r) * berat;
        e[1] += linear(g) * berat;
        e[2] += linear(b) * berat;
        e[3] += berat;
        e[4] += 1;
      }
    }
    const mula = keluar.p.length / 3;
    const nombor = new Map(guna.map((k, q) => [k, mula + q]));
    for (const k of guna) {
      const [r, g, b, berat] = jumlah.get(k);
      const kosong = berat < 0.01;
      const w = kosong
        ? sampel(uv[k * 2], uv[k * 2 + 1])
            .slice(0, 3)
            .map(linear)
        : [r / berat, g / berat, b / berat];
      keluar.c.push(...w);
      keluar.p.push(...pos.subarray(k * 3, k * 3 + 3));
      keluar.n.push(...Nc.subarray(k * 3, k * 3 + 3));
      keluar.s.push(...[0, 1, 2, 3].map((q) => petaSendi[S[k * 4 + q]]));
      keluar.w.push(...W.subarray(k * 4, k * 4 + 4));
    }
    const padat = (k) => (rambut ? jumlah.get(k)[3] / Math.max(1, jumlah.get(k)[4]) : 1);
    for (let t = 0; t < baki.length; t += 3) {
      const tiga = [...baki.subarray(t, t + 3)];
      // Hujung kad rambut yang hampir lutsinar dibuang; bakinya pejal.
      if (tiga.reduce((x, k) => x + padat(k), 0) / 3 < 0.2) continue;
      keluar.i.push(...tiga.map((k) => nombor.get(k)));
      // Helaian rambut asal dilukis dua muka; di sini muka kedua ditulis terus supaya satu bahan mencukupi.
      if (rambut) keluar.i.push(...tiga.reverse().map((k) => nombor.get(k)));
    }
  }
  return keluar;
}

const nama = readdirSync(DARI)
  .filter((f) => /^(awam|terima|chef)-.*\.glb$/.test(f))
  .map((f) => f.slice(0, -4));
const kepingan = [];
let panjang = 0;
let asal = 0;
const g = {
  asset: { version: "2.0", generator: "bakar-orang-jauh" },
  extensionsUsed: ["KHR_mesh_quantization", "EXT_meshopt_compression"],
  extensionsRequired: ["KHR_mesh_quantization", "EXT_meshopt_compression"],
  scene: 0,
  scenes: [{ nodes: [] }],
  nodes: [],
  meshes: [],
  accessors: [],
  bufferViews: [],
};
function tulis(tatasusun, lebar, type, componentType, normalized, had = {}) {
  const T = JENIS[componentType];
  const skala = normalized ? { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 }[componentType] : 1;
  const count = tatasusun.length / lebar;
  const sasaran = type === "SCALAR" ? 34963 : 34962;
  const isi = sasaran === 34963 ? lebar : Math.ceil((lebar * T.BYTES_PER_ELEMENT) / 4) * (4 / T.BYTES_PER_ELEMENT);
  const b = new T(count * isi);
  for (let k = 0; k < count; k++)
    for (let c = 0; c < lebar; c++) {
      const x = tatasusun[k * lebar + c];
      b[k * isi + c] = componentType === 5126 ? x : Math.round(x * skala);
    }
  const indeks = sasaran === 34963;
  const langkah = isi * T.BYTES_PER_ELEMENT;
  const mode = indeks ? "TRIANGLES" : "ATTRIBUTES";
  const mampat = Buffer.from(MeshoptEncoder.encodeGltfBuffer(new Uint8Array(b.buffer), count, langkah, mode));
  const view = { buffer: 1, byteOffset: asal, byteLength: b.byteLength, target: sasaran };
  if (!indeks) view.byteStride = langkah;
  view.extensions = {
    EXT_meshopt_compression: {
      buffer: 0,
      byteOffset: panjang,
      byteLength: mampat.length,
      byteStride: langkah,
      count,
      mode,
    },
  };
  asal += Math.ceil(b.byteLength / 4) * 4;
  g.bufferViews.push(view);
  g.accessors.push({ bufferView: g.bufferViews.length - 1, componentType, normalized, count, type, ...had });
  const penuh = Buffer.alloc(Math.ceil(mampat.length / 4) * 4);
  mampat.copy(penuh);
  kepingan.push(penuh);
  panjang += penuh.length;
  return g.accessors.length - 1;
}
const hasil = await Promise.all(nama.map(bakar));
for (const [k, o] of hasil.entries()) {
  // Bucu disusun mengikut urutan segi tiga dan kedudukan dibundarkan kepada 0.12 mm supaya fail mampat dengan baik.
  const [peta, unik] = MeshoptEncoder.reorderMesh(new Uint32Array(o.i), true, true);
  o.i = o.i.map((q) => peta[q]);
  for (const [kunci, lebar] of Object.entries({ p: 3, n: 3, c: 3, s: 4, w: 4 })) {
    const susun = new Array(unik * lebar);
    for (const [q, x] of o[kunci].entries()) {
      const ke = peta[Math.floor(q / lebar)];
      if (ke < unik) susun[ke * lebar + (q % lebar)] = kunci === "p" ? Math.round(x * 8192) / 8192 : x;
    }
    o[kunci] = susun;
  }
  // Berat ditulis dalam bait; jumlahnya mesti tepat 255.
  for (let q = 0; q < o.w.length; q += 4) {
    const w = o.w.slice(q, q + 4).map((x) => Math.round(x * 255));
    w[w.indexOf(Math.max(...w))] += 255 - w.reduce((a, b) => a + b, 0);
    for (const [c, x] of w.entries()) o.w[q + c] = x / 255;
  }
  const paksi = [0, 1, 2].map((c) => o.p.filter((_, q) => q % 3 === c).map(Math.fround));
  const kecil = (a) => a.reduce((x, y) => Math.min(x, y));
  const besar = (a) => a.reduce((x, y) => Math.max(x, y));
  g.meshes.push({
    name: nama[k],
    primitives: [
      {
        attributes: {
          POSITION: tulis(o.p, 3, "VEC3", 5126, false, { min: paksi.map(kecil), max: paksi.map(besar) }),
          NORMAL: tulis(o.n, 3, "VEC3", 5120, true),
          COLOR_0: tulis(o.c, 3, "VEC3", 5123, true),
          JOINTS_0: tulis(o.s, 4, "VEC4", 5121, false),
          WEIGHTS_0: tulis(o.w, 4, "VEC4", 5121, true),
        },
        indices: tulis(o.i, 1, "SCALAR", 5123, false),
      },
    ],
  });
  g.nodes.push({ name: nama[k], mesh: k });
  g.scenes[0].nodes.push(k);
  console.log(nama[k].padEnd(10), o.p.length / 3, "bucu", o.i.length / 3, "segi tiga");
}
g.buffers = [
  { byteLength: panjang },
  { byteLength: asal, extensions: { EXT_meshopt_compression: { fallback: true } } },
];
let teks = Buffer.from(JSON.stringify(g));
teks = Buffer.concat([teks, Buffer.alloc((4 - (teks.length % 4)) % 4, 0x20)]);
const bin = Buffer.concat(kepingan);
const kepala = Buffer.alloc(20);
[0x46546c67, 2, 28 + teks.length + bin.length, teks.length, 0x4e4f534a].forEach((x, k) =>
  kepala.writeUInt32LE(x, k * 4),
);
const antara = Buffer.alloc(8);
antara.writeUInt32LE(bin.length, 0);
antara.writeUInt32LE(0x004e4942, 4);
mkdirSync(KE, { recursive: true });
writeFileSync(`${KE}semua.glb`, Buffer.concat([kepala, teks, antara, bin]));
console.log("KB", Math.round((28 + teks.length + bin.length) / 1024));
