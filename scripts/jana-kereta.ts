/**
 * Jana fail GLB kereta yang dilukis dengan kod, dan kemas kini ukurannya dalam `kenderaan-data.json`.
 *   npx vite-node scripts/jana-kereta.ts [sedan hatchback van]
 * Bentuknya dalam `src/components/3d/realistik/kereta-reka.ts`.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
import sharp from "sharp";
import type * as THREE from "three";
import { lukisKereta, petakKereta, ukuranKereta } from "../src/components/3d/realistik/kereta-lukis";
import { type NamaKereta, REKA_KERETA } from "../src/components/3d/realistik/kereta-reka";

const DATA = "src/components/3d/realistik/kenderaan-data.json";
/** Sisihan bentuk yang dibenarkan, dalam meter, dan had segi tiga. */
const MUDAH: [RegExp, number, number][] = [
  [/^badan$/, 0.0006, 0],
  [/^badan~1$/, 0.012, 5200],
  [/^roda.*~1$/, 0.004, 520],
  [/^roda/, 0.0003, 0],
];

await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const data = JSON.parse(readFileSync(DATA, "utf8"));
const pilihan = process.argv.slice(2).filter((n): n is NamaKereta => n in REKA_KERETA);

for (const nama of pilihan.length ? pilihan : (Object.keys(REKA_KERETA) as NamaKereta[])) {
  const bahagian = lukisKereta(nama, data[nama].roda);
  const keping: Buffer[] = [];
  const [paparan, aksesor, jaring, nod]: object[][] = [[], [], [], []];
  let [ofset, asal] = [0, 0];
  const simpan = (b: Buffer) => {
    const mula = ofset;
    keping.push(b, Buffer.alloc((4 - (b.length % 4)) % 4));
    ofset += b.length + keping[keping.length - 1].length;
    return mula;
  };
  const tulis = (
    d: ArrayBufferView,
    count: number,
    langkah: number,
    mode: "ATTRIBUTES" | "TRIANGLES",
    ciri: object,
  ) => {
    const sumber = new Uint8Array(d.buffer, d.byteOffset, d.byteLength);
    const mampat = Buffer.from(MeshoptEncoder.encodeGltfBuffer(sumber, count, langkah, mode));
    const letak = {
      buffer: 0,
      byteOffset: simpan(mampat),
      byteLength: mampat.length,
      byteStride: langkah,
      count,
      mode,
    };
    paparan.push({
      buffer: 1,
      byteOffset: asal,
      byteLength: sumber.length,
      ...(mode === "ATTRIBUTES" && { byteStride: langkah }),
      extensions: { EXT_meshopt_compression: letak },
    });
    asal += (sumber.length + 3) & ~3;
    aksesor.push({ bufferView: paparan.length - 1, count, ...ciri });
    return aksesor.length - 1;
  };
  const ringkasan: string[] = [];
  for (const [nod1, g] of Object.entries(bahagian)) {
    const [, sisih, had] = MUDAH.find(([p]) => p.test(nod1)) ?? MUDAH[0];
    const { indeks, p, n, uv } = ringankan(g, sisih, had);
    const bil = p.length / 3;
    const skala = p.reduce((a, v) => Math.max(a, Math.abs(v)), 0);
    const [qp, qn, qu] = [new Int16Array(bil * 4), new Int16Array(bil * 4), new Uint16Array(bil * 2)];
    const [kecil, besar] = [
      [32767, 32767, 32767],
      [-32767, -32767, -32767],
    ];
    for (let i = 0; i < bil; i++) {
      for (let k = 0; k < 3; k++) {
        const v = Math.round((p[i * 3 + k] / skala) * 32767);
        qp[i * 4 + k] = v;
        kecil[k] = Math.min(kecil[k], v);
        besar[k] = Math.max(besar[k], v);
        qn[i * 4 + k] = Math.round(n[i * 3 + k] * 32767);
      }
      qu[i * 2] = Math.round(uv[i * 2] * 65535);
      qu[i * 2 + 1] = Math.round(uv[i * 2 + 1] * 65535);
    }
    const attributes = {
      POSITION: tulis(qp, bil, 8, "ATTRIBUTES", {
        componentType: 5122,
        type: "VEC3",
        normalized: true,
        min: kecil,
        max: besar,
      }),
      NORMAL: tulis(qn, bil, 8, "ATTRIBUTES", { componentType: 5122, type: "VEC3", normalized: true }),
      TEXCOORD_0: tulis(qu, bil, 4, "ATTRIBUTES", { componentType: 5123, type: "VEC2", normalized: true }),
    };
    const indices = tulis(new Uint16Array(indeks), indeks.length, 2, "TRIANGLES", {
      componentType: 5123,
      type: "SCALAR",
    });
    nod.push({ name: nod1, mesh: jaring.length, scale: [skala, skala, skala] });
    jaring.push({ name: nod1, primitives: [{ attributes, indices, material: 0 }] });
    if (!nod1.includes("kanan") && !nod1.includes("roda-belakang")) ringkasan.push(`${nod1} ${indeks.length / 3}`);
  }

  const { sisi, warna, sifat, topeng } = petakKereta(data[nama].cat);
  const gambar = async (d: Uint8Array, lebar: number) => {
    const png = await sharp(d, { raw: { width: lebar, height: lebar, channels: 4 } })
      .png()
      .toBuffer();
    const byteOffset = simpan(png);
    paparan.push({ buffer: 0, byteOffset, byteLength: png.length });
    return { bufferView: paparan.length - 1, mimeType: "image/png" };
  };
  const images = [
    await gambar(warna, sisi),
    await gambar(sifat, sisi),
    // Rata: bahan kenderaan lain memakai peta normal, jadi program shader yang sama dapat dikongsi.
    await gambar(new Uint8Array([128, 128, 255, 255]), 1),
    await gambar(topeng, sisi),
  ];
  const j = {
    asset: { version: "2.0", generator: "scripts/jana-kereta.ts" },
    extensionsUsed: ["EXT_meshopt_compression", "KHR_mesh_quantization"],
    extensionsRequired: ["EXT_meshopt_compression", "KHR_mesh_quantization"],
    scene: 0,
    scenes: [{ nodes: nod.map((_, i) => i) }],
    nodes: nod,
    meshes: jaring,
    materials: [
      {
        name: nama,
        pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicRoughnessTexture: { index: 1 } },
        normalTexture: { index: 2 },
        emissiveTexture: { index: 3 },
        emissiveFactor: [0, 0, 0],
      },
    ],
    // Setiap petak satu warna rata, jadi tekstur tidak boleh ditapis antara petak.
    samplers: [{ magFilter: 9728, minFilter: 9728 }],
    textures: images.map((_, source) => ({ source, sampler: 0 })),
    images,
    accessors: aksesor,
    bufferViews: paparan,
    buffers: [{ byteLength: ofset }, { byteLength: asal, extensions: { EXT_meshopt_compression: { fallback: true } } }],
  };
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
  const glb = Buffer.concat([kepala, teks, bin, ...keping]);
  writeFileSync(`public/aset/jalan/${nama}.glb`, glb);
  Object.assign(data[nama], ukuranKereta(nama));
  console.log(nama, `${(glb.length / 1024).toFixed(0)} KB`, ringkasan.join(", "));
}
writeFileSync(DATA, `${JSON.stringify(data)}\n`);

/** Buang segi tiga yang tidak mengubah bentuk, kemudian susun bucu mengikut turutan lukisan. */
function ringankan(g: THREE.BufferGeometry, sisih: number, had: number) {
  const p = new Float32Array(g.attributes.position.array);
  const n = g.attributes.normal.array;
  const uv = g.attributes.uv.array;
  const saiz = MeshoptSimplifier.getScale(p, 3);
  const [mudah] = MeshoptSimplifier.simplify(new Uint32Array(g.index?.array ?? []), p, 3, had * 3, sisih / saiz);
  const [susun, bil] = MeshoptEncoder.reorderMesh(mudah, true, true);
  const hasil = {
    indeks: mudah,
    p: new Float32Array(bil * 3),
    n: new Float32Array(bil * 3),
    uv: new Float32Array(bil * 2),
  };
  for (let i = 0; i < susun.length; i++) {
    const ke = susun[i];
    if (ke === 0xffffffff) continue;
    for (let k = 0; k < 3; k++) {
      hasil.p[ke * 3 + k] = p[i * 3 + k];
      hasil.n[ke * 3 + k] = n[i * 3 + k];
    }
    for (let k = 0; k < 2; k++) hasil.uv[ke * 2 + k] = uv[i * 2 + k];
  }
  return hasil;
}
