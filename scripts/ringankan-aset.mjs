// Memampatkan semula gambar dalam GLB dan tekstur realistik. Bentuk, rangka dan animasi tidak disentuh.
// Jalankan sekali sahaja selepas aset disusun semula: node scripts/ringankan-aset.mjs
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const ASET = "public/aset/";
/** Topeng rambut dan kain menyimpan kebanyakan baitnya dalam alfa tanpa susut; alfa bersusut tidak kelihatan. */
const MUTU = {
  warna: { quality: 75, alphaQuality: 70 },
  normal: { quality: 74 },
  kasar: { quality: 70 },
  topeng: { quality: 74, alphaQuality: 70 },
};

async function mampat(asal, jenis, lebarMaks = 4096) {
  const g = sharp(asal);
  const { width } = await g.metadata();
  // Petak warna kereta lukisan: mampatan bersusut mencampurkan warna petak yang berjiran.
  if (width <= 16) return asal;
  const baru = await (width > lebarMaks ? g.resize(lebarMaks) : g).webp({ ...MUTU[jenis], effort: 6 }).toBuffer();
  // Penjimatan kecil tidak berbaloi dengan satu lagi susutan mutu.
  return baru.length < asal.length * 0.92 ? baru : asal;
}

function jenisGambar(j) {
  const jenis = {};
  const tanda = (tekstur, nama) => {
    if (!tekstur) return;
    const t = j.textures[tekstur.index];
    jenis[t.extensions?.EXT_texture_webp?.source ?? t.source] ??= nama;
  };
  for (const m of j.materials ?? []) {
    tanda(m.pbrMetallicRoughness?.baseColorTexture, "warna");
    tanda(m.normalTexture, "normal");
    tanda(m.pbrMetallicRoughness?.metallicRoughnessTexture, "kasar");
    tanda(m.emissiveTexture, "topeng");
    tanda(m.occlusionTexture, "topeng");
  }
  return jenis;
}

async function ringankanGlb(fail) {
  const b = readFileSync(fail);
  const panjangJson = b.readUInt32LE(12);
  const j = JSON.parse(b.subarray(20, 20 + panjangJson));
  const bin = b.subarray(28 + panjangJson);
  const jenis = jenisGambar(j);
  const gambar = new Map((j.images ?? []).map((i, k) => [i.bufferView, jenis[k] ?? "warna"]));
  // Rambut dan tudung orang awam jarang dilihat dari dekat; kurier pemain kekal penuh.
  const lebarMaks = /orang.(?!kurier)/.test(fail) ? { warna: 1024, topengRambut: 576 } : {};
  const berlubang = new Set(
    (j.materials ?? [])
      .filter((m) => m.alphaMode === "MASK" && m.pbrMetallicRoughness?.baseColorTexture)
      .map((m) => j.textures[m.pbrMetallicRoughness.baseColorTexture.index])
      .map((t) => j.images[t.extensions?.EXT_texture_webp?.source ?? t.source].bufferView),
  );
  const keping = [];
  let o = 0;
  for (const [k, v] of j.bufferViews.entries()) {
    // Paparan yang dimampatkan meshopt menyimpan alamat sebenarnya dalam sambungan.
    const s = v.extensions?.EXT_meshopt_compression ?? v;
    let d = bin.subarray(s.byteOffset ?? 0, (s.byteOffset ?? 0) + s.byteLength);
    if (gambar.has(k)) d = await mampat(d, gambar.get(k), berlubang.has(k) ? lebarMaks.topengRambut : lebarMaks.warna);
    s.byteOffset = o;
    s.byteLength = d.length;
    const isi = (4 - (d.length % 4)) % 4;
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
  const baru = Buffer.concat([kepala, teks, kepalaBin, ...keping]);
  writeFileSync(fail, baru);
  return [b.length, baru.length];
}

async function ringankanGambar(fail) {
  const asal = readFileSync(fail);
  // Kekasaran dan bayang sentuh berubah perlahan; separuh resolusi tidak kelihatan.
  const kasar = /_arm/.test(fail);
  const baru = await mampat(asal, /_nor_gl/.test(fail) ? "normal" : kasar ? "kasar" : "warna", kasar ? 512 : undefined);
  if (baru !== asal) writeFileSync(fail, baru);
  return [asal.length, baru.length];
}

for (const d of ["orang", "jalan", "kepala", "tex"]) {
  const senarai = readdirSync(ASET + d).filter((f) => (d === "tex" ? /\.webp$/ : /\.glb$/).test(f));
  const saiz = await Promise.all(
    senarai.map((f) => (d === "tex" ? ringankanGambar : ringankanGlb)(`${ASET}${d}/${f}`)),
  );
  const [dulu, kini] = [0, 1].map((k) => saiz.reduce((a, s) => a + s[k], 0) / 1e6);
  process.stdout.write(`${d}: ${dulu.toFixed(2)} kepada ${kini.toFixed(2)} MB\n`);
}
