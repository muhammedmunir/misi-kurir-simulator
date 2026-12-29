// Membersihkan tekstur kenderaan. Serpihan UV kecil di tepi panel membawa warna rawak dan kelihatan seperti calar pada
// cat cerah; ruang antara kepingan pula bocor ke sambungan panel. Kedua-duanya diisi dengan cat di sekelilingnya.
// Jalankan pada aset asal sebelum ringankan-aset.mjs: node scripts/baiki-cat.mjs
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { MeshoptDecoder } from "meshoptimizer";
import sharp from "sharp";

const DIR = "public/aset/jalan/";
const DATA = JSON.parse(readFileSync("src/components/3d/realistik/kenderaan-data.json", "utf8"));
const KERETA = new Set(["hatchback", "sedan", "teksi", "suv", "van-kecil", "van", "lori"]);
/** Serpihan lebih besar daripada ini (m²) ialah bahagian sebenar. */
const LUAS_SERPIHAN = 0.006;
const MUTU = [
  { quality: 74, effort: 6 },
  { quality: 66, effort: 6 },
  { quality: 72, effort: 6 },
  { quality: 72, alphaQuality: 65, effort: 6 },
];
const JENIS = {
  5120: Int8Array,
  5121: Uint8Array,
  5122: Int16Array,
  5123: Uint16Array,
  5125: Uint32Array,
  5126: Float32Array,
};
const PENUH = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 };
const BIL = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
await MeshoptDecoder.ready;

function pembaca(j, bin) {
  const nyah = (v) => {
    const e = v.extensions?.EXT_meshopt_compression;
    if (!e) return new Uint8Array(bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength));
    const d = new Uint8Array(e.count * e.byteStride);
    const s = bin.subarray(e.byteOffset ?? 0, (e.byteOffset ?? 0) + e.byteLength);
    MeshoptDecoder.decodeGltfBuffer(d, e.count, e.byteStride, s, e.mode, e.filter);
    return d;
  };
  return (i) => {
    const a = j.accessors[i];
    const v = j.bufferViews[a.bufferView];
    const d = nyah(v);
    const [J, c] = [JENIS[a.componentType], BIL[a.type]];
    const langkah = v.byteStride ?? c * J.BYTES_PER_ELEMENT;
    const hasil = new Float64Array(a.count * c);
    for (let k = 0; k < a.count; k++) {
      const x = new J(d.buffer, (a.byteOffset ?? 0) + k * langkah, c);
      for (let q = 0; q < c; q++) hasil[k * c + q] = a.normalized ? x[q] / PENUH[a.componentType] : x[q];
    }
    return hasil;
  };
}

/** Setiap piksel yang pusatnya di dalam segi tiga UV. */
function lukis(t, W, H, tulis) {
  const P = [0, 1, 2].map((k) => [t.uv[k * 2] * W - 0.5, t.uv[k * 2 + 1] * H - 0.5]);
  const [xs, ys] = [P.map((p) => p[0]), P.map((p) => p[1])];
  const A = (P[1][0] - P[0][0]) * (P[2][1] - P[0][1]) - (P[2][0] - P[0][0]) * (P[1][1] - P[0][1]);
  if (!A) return;
  const sisi = (a, b, x, y) => ((P[b][0] - P[a][0]) * (y - P[a][1]) - (P[b][1] - P[a][1]) * (x - P[a][0])) / A;
  for (let y = Math.max(0, Math.ceil(Math.min(...ys))); y <= Math.min(H - 1, Math.max(...ys)); y++)
    for (let x = Math.max(0, Math.ceil(Math.min(...xs))); x <= Math.min(W - 1, Math.max(...xs)); x++)
      if (sisi(0, 1, x, y) >= 0 && sisi(1, 2, x, y) >= 0 && sisi(2, 0, x, y) >= 0) tulis(y * W + x);
}

function segiTiga(j, baca) {
  const senarai = [];
  for (const nod of j.nodes) {
    if (nod.mesh === undefined) continue;
    const s = nod.scale ?? [1, 1, 1];
    for (const p of j.meshes[nod.mesh].primitives) {
      const [pos, uv, ix] = [p.attributes.POSITION, p.attributes.TEXCOORD_0, p.indices].map(baca);
      const tr = j.materials[p.material].pbrMetallicRoughness.baseColorTexture.extensions?.KHR_texture_transform;
      const [S, O] = [tr?.scale ?? [1, 1], tr?.offset ?? [0, 0]];
      for (let i = 0; i < ix.length; i += 3) {
        const v = [ix[i], ix[i + 1], ix[i + 2]];
        senarai.push({
          nod: nod.name,
          v,
          pos: v.map((k) => [0, 1, 2].map((q) => pos[k * 3 + q] * s[q])),
          uv: v.flatMap((k) => [uv[k * 2] * S[0] + O[0], uv[k * 2 + 1] * S[1] + O[1]]),
        });
      }
    }
  }
  return senarai;
}

const tolak = (a, b) => a.map((x, i) => x - b[i]);
function luas([a, b, c]) {
  const [u, v] = [tolak(b, a), tolak(c, a)];
  return Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
}

/** Serpihan kecil badan yang kebanyakan jirannya cat. Mengembalikan segi tiga dengan topeng pintu jirannya. */
function serpihan(semua, topeng) {
  const badan = semua.filter((t) => t.nod.startsWith("badan"));
  const induk = new Map();
  const cari = (x) => {
    let r = x;
    while (induk.get(r) !== r) r = induk.get(r);
    induk.set(x, r);
    return r;
  };
  const kunciP = (p) => p.map((x) => Math.round(x * 2000)).join();
  for (const t of badan) {
    t.kunci = t.pos.map(kunciP);
    t.sudut = t.kunci.map((k, i) => `${t.nod}|${k}|${t.uv.slice(i * 2, i * 2 + 2).map((x) => Math.round(x * 8192))}`);
    for (const s of t.sudut) if (!induk.has(s)) induk.set(s, s);
    for (const s of t.sudut.slice(1)) induk.set(cari(s), cari(t.sudut[0]));
  }
  const pulau = new Map();
  const tepi = new Map();
  for (const t of badan) {
    const id = cari(t.sudut[0]);
    if (!pulau.has(id)) pulau.set(id, { luas: 0, cat: 0, kaca: 0, lampu: 0, pintu: 0, segi: [], jiran: new Map() });
    const p = pulau.get(id);
    const a = luas(t.pos) + 1e-9;
    const u = (t.uv[0] + t.uv[2] + t.uv[4]) / 3;
    const v = (t.uv[1] + t.uv[3] + t.uv[5]) / 3;
    const k =
      (Math.min(topeng.H - 1, Math.floor(v * topeng.H)) * topeng.W + Math.min(topeng.W - 1, Math.floor(u * topeng.W))) *
      4;
    p.luas += a;
    p.kaca += a * (topeng.d[k] / 255);
    p.pintu += a * (topeng.d[k + 1] / 255);
    p.lampu += a * (topeng.d[k + 2] / 255);
    p.cat += a * ((topeng.d[k + 3] - 64) / 191);
    p.segi.push(t);
    for (let i = 0; i < 3; i++) {
      const [m, n] = [t.kunci[i], t.kunci[(i + 1) % 3]];
      const e = `${t.nod}|${m < n ? `${m}|${n}` : `${n}|${m}`}`;
      if (!tepi.has(e)) tepi.set(e, []);
      tepi.get(e).push([id, Math.hypot(...tolak(t.pos[i], t.pos[(i + 1) % 3]))]);
    }
  }
  for (const e of tepi.values())
    for (const [a, l] of e)
      for (const [b] of e) if (a !== b) pulau.get(a).jiran.set(b, (pulau.get(a).jiran.get(b) ?? 0) + l);
  for (const p of pulau.values()) p.isCat = p.cat / p.luas > 0.7 && p.kaca / p.luas < 0.4 && p.lampu / p.luas < 0.4;
  const hasil = [];
  for (let pusingan = 0; pusingan < 5; pusingan++) {
    const baru = [];
    for (const p of pulau.values()) {
      if (p.isCat || p.luas > LUAS_SERPIHAN) continue;
      let [semuaL, catL, pintuL] = [0, 0, 0];
      for (const [id, l] of p.jiran) {
        const q = pulau.get(id);
        semuaL += l;
        if (q.isCat) [catL, pintuL] = [catL + l, pintuL + (l * q.pintu) / q.luas];
      }
      if (catL > semuaL * 0.6) baru.push([p, pintuL / catL]);
    }
    if (!baru.length) break;
    for (const [p, pintu] of baru) {
      p.isCat = true;
      p.pintu = pintu * p.luas;
      hasil.push(...p.segi.map((t) => ({ ...t, pintu: Math.round(pintu) * 255 })));
    }
  }
  return hasil;
}

/** Isi piksel yang tidak digunakan mana-mana segi tiga dengan piksel terdekat yang digunakan. */
function kembang(d, saluran, W, H, guna) {
  const giliran = new Int32Array(W * H);
  const sudah = Uint8Array.from(guna);
  let [baca, tulis] = [0, 0];
  for (let i = 0; i < W * H; i++) if (guna[i]) giliran[tulis++] = i;
  while (baca < tulis) {
    const i = giliran[baca++];
    const x = i % W;
    for (const k of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) {
      if (k < 0 || k >= W * H || sudah[k]) continue;
      sudah[k] = 1;
      for (let s = 0; s < saluran; s++) d[k * saluran + s] = d[i * saluran + s];
      giliran[tulis++] = k;
    }
  }
}

const srgb = (x) => Math.round(255 * (x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055));

async function baiki(fail) {
  const nama = fail.replace(".glb", "");
  const b = readFileSync(DIR + fail);
  const n = b.readUInt32LE(12);
  const j = JSON.parse(b.subarray(20, 20 + n));
  const bin = b.subarray(28 + n);
  const m = j.materials[0];
  const sumber = (t) => j.textures[t.index].extensions?.EXT_texture_webp?.source ?? j.textures[t.index].source;
  const gambar = [
    m.pbrMetallicRoughness.baseColorTexture,
    m.pbrMetallicRoughness.metallicRoughnessTexture,
    m.normalTexture,
    m.emissiveTexture,
  ].map(sumber);
  const muat = await Promise.all(
    gambar.map(async (g) => {
      const v = j.bufferViews[j.images[g].bufferView];
      const s = sharp(bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength));
      const { data, info } = await s.raw().toBuffer({ resolveWithObject: true });
      return { d: data, W: info.width, H: info.height, s: info.channels };
    }),
  );
  const semua = segiTiga(j, pembaca(j, bin));
  const cat = KERETA.has(nama) ? serpihan(semua, muat[3]) : [];
  const dibaiki = new Set(cat.map((t) => t.uv.join()));
  const warna = DATA[nama].cat.map(srgb);
  const ganti = new Map();
  for (const [k, g] of muat.entries()) {
    const guna = new Uint8Array(g.W * g.H);
    for (const t of semua)
      if (!dibaiki.has(t.uv.join()))
        lukis(t, g.W, g.H, (i) => {
          guna[i] = 1;
        });
    for (const t of cat)
      lukis(t, g.W, g.H, (i) => {
        if (guna[i] === 1) return;
        guna[i] = 2;
        const isi = [warna, [255, 110, 0], [128, 128, 255], [0, t.pintu, 0, 255]][k];
        for (let s = 0; s < g.s; s++) g.d[i * g.s + s] = isi[s] ?? 255;
      });
    kembang(g.d, g.s, g.W, g.H, guna);
    ganti.set(
      j.images[gambar[k]].bufferView,
      await sharp(g.d, { raw: { width: g.W, height: g.H, channels: g.s } })
        .webp(MUTU[k])
        .toBuffer(),
    );
  }
  const keping = [];
  let o = 0;
  for (const [k, v] of j.bufferViews.entries()) {
    const s = v.extensions?.EXT_meshopt_compression ?? v;
    const d = ganti.get(k) ?? bin.subarray(s.byteOffset ?? 0, (s.byteOffset ?? 0) + s.byteLength);
    const isi = (4 - (d.length % 4)) % 4;
    s.byteOffset = o;
    s.byteLength = d.length;
    keping.push(d, Buffer.alloc(isi));
    o += d.length + isi;
  }
  j.buffers[0].byteLength = o;
  let teks = Buffer.from(JSON.stringify(j));
  teks = Buffer.concat([teks, Buffer.alloc((4 - (teks.length % 4)) % 4, 0x20)]);
  const kepala = Buffer.alloc(20);
  kepala.write("glTF", 0);
  kepala.writeUInt32LE(2, 4);
  kepala.writeUInt32LE(28 + teks.length + o, 8);
  kepala.writeUInt32LE(teks.length, 12);
  kepala.write("JSON", 16);
  const kepalaBin = Buffer.alloc(8);
  kepalaBin.writeUInt32LE(o, 0);
  kepalaBin.write("BIN\0", 4);
  writeFileSync(DIR + fail, Buffer.concat([kepala, teks, kepalaBin, ...keping]));
  process.stdout.write(
    `${nama}: ${cat.length} segi tiga dicat, ${b.length >> 10} kepada ${(28 + teks.length + o) >> 10} KB\n`,
  );
}

await Promise.all(
  readdirSync(DIR)
    .filter((f) => DATA[f.replace(".glb", "")])
    .map(baiki),
);
