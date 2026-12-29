/**
 * Buang kunci animasi yang boleh diinterpolasi semula daripada jirannya. Gerakan kekal dalam had yang tidak kelihatan:
 * putaran 0.12 darjah, kedudukan 0.4 mm. Selamat diulang. Selepas menjana semula klip dengan `sudut/alat/susun-watak.mjs`:
 *   node scripts/ringankan-gerak.mjs
 */
import { readFileSync, writeFileSync } from "node:fs";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import { Quaternion } from "three";

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const HAD = { rotation: (0.12 * Math.PI) / 180, translation: 0.0004, scale: 0.0004 };
const JENIS = { 5126: Float32Array, 5122: Int16Array, 5120: Int8Array };
const BIL = { SCALAR: 1, VEC3: 3, VEC4: 4 };
const [a, b, c] = [new Quaternion(), new Quaternion(), new Quaternion()];

function beza(v, x, y, k, w, putaran) {
  if (putaran) {
    c.slerpQuaternions(a.fromArray(v[x]).normalize(), b.fromArray(v[y]).normalize(), w);
    return c.angleTo(a.fromArray(v[k]).normalize());
  }
  return Math.hypot(...v[k].map((q, i) => q - (v[x][i] * (1 - w) + v[y][i] * w)));
}

/** Indeks kunci yang perlu dikekalkan (Douglas-Peucker). */
function pilih(t, v, putaran, had) {
  if (v.every((_, k) => beza(v, 0, 0, k, 0, putaran) < had)) return [0];
  const simpan = new Set([0, t.length - 1]);
  const kerja = [[0, t.length - 1]];
  while (kerja.length) {
    const [x, y] = kerja.pop();
    let [besar, di] = [had, -1];
    for (let k = x + 1; k < y; k++) {
      const e = beza(v, x, y, k, (t[k] - t[x]) / (t[y] - t[x]), putaran);
      if (e > besar) [besar, di] = [e, k];
    }
    if (di < 0) continue;
    simpan.add(di);
    kerja.push([x, di], [di, y]);
  }
  return [...simpan].sort((m, n) => m - n);
}

for (const nama of ["gerak-l", "gerak-p"]) {
  const fail = `public/aset/orang/${nama}.glb`;
  const glb = readFileSync(fail);
  const panjang = glb.readUInt32LE(12);
  const j = JSON.parse(glb.subarray(20, 20 + panjang));
  const mula = 28 + panjang;
  const baca = (i) => {
    const s = j.accessors[i];
    const e = j.bufferViews[s.bufferView].extensions.EXT_meshopt_compression;
    const d = new Uint8Array(e.count * e.byteStride);
    MeshoptDecoder.decodeGltfBuffer(
      d,
      e.count,
      e.byteStride,
      glb.subarray(mula + e.byteOffset, mula + e.byteOffset + e.byteLength),
      e.mode,
      e.filter,
    );
    const J = JENIS[s.componentType];
    const bil = BIL[s.type];
    const isi = Array.from({ length: s.count }, (_, k) => new J(d.buffer, k * e.byteStride, bil));
    return { ...s, d, langkah: e.byteStride, isi };
  };
  const [aksesor, paparan, keping, siap] = [[], [], [], new Map()];
  let [ofset, asal] = [0, 0];
  const tulis = (s, kunci) => {
    const d = new Uint8Array(kunci.length * s.langkah);
    for (const [n, k] of kunci.entries()) d.set(s.d.subarray(k * s.langkah, (k + 1) * s.langkah), n * s.langkah);
    const tanda = `${s.type}|${s.componentType}|${Buffer.from(d).toString("base64")}`;
    const ada = siap.get(tanda);
    if (ada !== undefined) return ada;
    const count = kunci.length;
    const mampat = Buffer.from(MeshoptEncoder.encodeGltfBuffer(d, count, s.langkah, "ATTRIBUTES"));
    const e = {
      buffer: 0,
      byteOffset: ofset,
      byteLength: mampat.length,
      byteStride: s.langkah,
      count,
      mode: "ATTRIBUTES",
    };
    paparan.push({
      buffer: 1,
      byteOffset: asal,
      byteLength: d.length,
      byteStride: s.langkah,
      extensions: { EXT_meshopt_compression: e },
    });
    keping.push(mampat, Buffer.alloc((4 - (mampat.length % 4)) % 4));
    ofset += mampat.length + keping.at(-1).length;
    asal += d.length;
    aksesor.push({
      bufferView: paparan.length - 1,
      componentType: s.componentType,
      count,
      type: s.type,
      ...(s.normalized && { normalized: true }),
      ...(s.type === "SCALAR" && { min: [s.isi[kunci[0]][0]], max: [s.isi[kunci.at(-1)][0]] }),
    });
    siap.set(tanda, aksesor.length - 1);
    return aksesor.length - 1;
  };
  let [dahulu, kini] = [0, 0];
  for (const klip of j.animations) {
    for (const { sampler, target } of klip.channels) {
      const s = klip.samplers[sampler];
      const [masa, nilai] = [baca(s.input), baca(s.output)];
      const putaran = target.path === "rotation";
      const v = nilai.isi.map((x) => (nilai.componentType === 5122 ? [...x].map((y) => y / 32767) : [...x]));
      const kunci = pilih(
        masa.isi.map((x) => x[0]),
        v,
        putaran,
        HAD[target.path],
      );
      dahulu += v.length;
      kini += kunci.length;
      s.input = tulis(masa, kunci);
      s.output = tulis(nilai, kunci);
    }
  }
  j.accessors = aksesor;
  j.bufferViews = paparan;
  j.buffers[0].byteLength = ofset;
  j.buffers[1].byteLength = asal;
  let teks = Buffer.from(JSON.stringify(j));
  teks = Buffer.concat([teks, Buffer.alloc((4 - (teks.length % 4)) % 4, 32)]);
  const kepala = Buffer.alloc(20);
  kepala.write("glTF", 0);
  kepala.writeUInt32LE(2, 4);
  kepala.writeUInt32LE(28 + teks.length + ofset, 8);
  kepala.writeUInt32LE(teks.length, 12);
  kepala.write("JSON", 16);
  const bin = Buffer.alloc(8);
  bin.writeUInt32LE(ofset, 0);
  bin.write("BIN\0", 4);
  writeFileSync(fail, Buffer.concat([kepala, teks, bin, ...keping]));
  console.log(
    nama,
    "kunci",
    dahulu,
    "kepada",
    kini,
    "saiz",
    glb.length >> 10,
    "kepada",
    (28 + teks.length + ofset) >> 10,
    "KB",
  );
}
