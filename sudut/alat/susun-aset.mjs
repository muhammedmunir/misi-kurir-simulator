// node sudut/alat/susun-aset.mjs
// Bina aset halaman daripada sumber asal di assets-src/r1: nod yang digunakan sahaja, tekstur WebP.
import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import sharp from "sharp";

const SUMBER = "assets-src/r1/";
const SASAR = "public/aset/";
const SAIZ = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const BIL = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

function bacaGlb(laluan) {
  const b = readFileSync(laluan);
  const n = b.readUInt32LE(12);
  return { g: JSON.parse(b.subarray(20, 20 + n)), bin: b.subarray(28 + n) };
}

function tulisGlb(laluan, g, kepingan) {
  let bin = Buffer.concat(kepingan);
  // Penimbal kedua (jika ada) ialah sandaran meshopt tanpa data
  g.buffers = [{ byteLength: bin.length }, ...(g.buffers ?? []).slice(1)];
  bin = Buffer.concat([bin, Buffer.alloc((4 - (bin.length % 4)) % 4)]);
  let j = Buffer.from(JSON.stringify(g));
  j = Buffer.concat([j, Buffer.alloc((4 - (j.length % 4)) % 4, 32)]);
  const h = Buffer.alloc(20);
  h.write("glTF");
  h.writeUInt32LE(2, 4);
  h.writeUInt32LE(28 + j.length + bin.length, 8);
  h.writeUInt32LE(j.length, 12);
  h.write("JSON", 16);
  const k = Buffer.alloc(8);
  k.writeUInt32LE(bin.length, 0);
  k.write("BIN\0", 4);
  mkdirSync(dirname(laluan), { recursive: true });
  writeFileSync(laluan, Buffer.concat([h, j, k, bin]));
  return 28 + j.length + bin.length;
}

/** Salin nod terpilih ke GLB baharu yang padat. */
async function padat(g, bacaView, bacaImej, nod, px, keluar) {
  const baru = {
    asset: g.asset,
    scene: 0,
    scenes: [{ nodes: [] }],
    nodes: [],
    meshes: [],
    materials: [],
    textures: [],
    images: [],
    samplers: g.samplers,
    accessors: [],
    bufferViews: [],
    extensionsUsed: ["EXT_texture_webp", "KHR_mesh_quantization"],
  };
  const kepingan = [];
  let ofset = 0;
  const view = (d, target) => {
    const isi = Buffer.concat([d, Buffer.alloc((4 - (d.length % 4)) % 4)]);
    baru.bufferViews.push({ buffer: 0, byteOffset: ofset, byteLength: d.length, ...(target && { target }) });
    kepingan.push(isi);
    ofset += isi.length;
    return baru.bufferViews.length - 1;
  };
  /** Padatkan atribut: indeks 16-bit, normal 8-bit, UV 16-bit. Kedudukan kekal float. */
  const ringkas = (a, d, jenis) => {
    const f = () => new Float32Array(d.buffer, d.byteOffset, d.length / 4);
    if (jenis === "indeks" && a.componentType === 5125) {
      const u = new Uint32Array(d.buffer, d.byteOffset, d.length / 4);
      if (u.every((v) => v < 65535)) return [{ componentType: 5123 }, Buffer.from(Uint16Array.from(u).buffer)];
    }
    if (jenis === "NORMAL" && a.componentType === 5126) {
      const v = f();
      const o = new Int8Array(a.count * 4);
      for (let i = 0; i < a.count; i++) for (let k = 0; k < 3; k++) o[i * 4 + k] = Math.round(v[i * 3 + k] * 127);
      return [{ componentType: 5120, normalized: true }, Buffer.from(o.buffer), 4];
    }
    if (jenis === "TEXCOORD_0" && a.componentType === 5126) {
      const v = f();
      if (v.every((q) => q >= 0 && q <= 1))
        return [
          { componentType: 5123, normalized: true, min: undefined, max: undefined },
          Buffer.from(Uint16Array.from(v, (q) => Math.round(q * 65535)).buffer),
        ];
    }
    return [{}, d];
  };
  const petaA = new Map();
  const akses = (i, target, jenis) => {
    if (petaA.has(i)) return petaA.get(i);
    const a = g.accessors[i];
    const { data, stride } = bacaView(a.bufferView);
    const lebar = SAIZ[a.componentType] * BIL[a.type];
    const d = Buffer.alloc(lebar * a.count);
    for (let k = 0; k < a.count; k++)
      data.copy(
        d,
        k * lebar,
        (a.byteOffset ?? 0) + k * (stride ?? lebar),
        (a.byteOffset ?? 0) + k * (stride ?? lebar) + lebar,
      );
    const [ubah, isi, langkah] = ringkas(a, d, jenis);
    baru.accessors.push({ ...a, ...ubah, byteOffset: 0, bufferView: view(isi, target) });
    if (langkah) baru.bufferViews.at(-1).byteStride = langkah;
    petaA.set(i, baru.accessors.length - 1);
    return baru.accessors.length - 1;
  };
  const petaT = new Map();
  const tekstur = async (i, normal) => {
    if (petaT.has(i)) return petaT.get(i);
    const t = g.textures[i];
    const d = await sharp(await bacaImej(t.source))
      .resize(px, px, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: normal ? 86 : 80, alphaQuality: 90 })
      .toBuffer();
    baru.images.push({ mimeType: "image/webp", bufferView: view(d) });
    baru.textures.push({ sampler: t.sampler, extensions: { EXT_texture_webp: { source: baru.images.length - 1 } } });
    petaT.set(i, baru.textures.length - 1);
    return baru.textures.length - 1;
  };
  const petaM = new Map();
  for (const n of g.nodes) {
    if (n.mesh === undefined || (nod && !nod.includes(n.name))) continue;
    const m = structuredClone(g.meshes[n.mesh]);
    for (const p of m.primitives) {
      for (const k of Object.keys(p.attributes)) {
        if (/^(TEXCOORD_[1-9]|COLOR|TANGENT)/.test(k)) delete p.attributes[k];
        else p.attributes[k] = akses(p.attributes[k], 34962, k);
      }
      p.indices = akses(p.indices, 34963, "indeks");
      if (!petaM.has(p.material)) {
        const b = structuredClone(g.materials[p.material]);
        const s = b.pbrMetallicRoughness ?? {};
        for (const [o, normal] of [
          [s.baseColorTexture],
          [s.metallicRoughnessTexture],
          [b.normalTexture, true],
          [b.occlusionTexture],
          [b.emissiveTexture],
        ])
          if (o) o.index = await tekstur(o.index, normal);
        b.extensions = undefined;
        baru.materials.push(b);
        petaM.set(p.material, baru.materials.length - 1);
      }
      p.material = petaM.get(p.material);
    }
    baru.meshes.push(m);
    baru.nodes.push({ ...n, children: undefined, mesh: baru.meshes.length - 1 });
    baru.scenes[0].nodes.push(baru.nodes.length - 1);
  }
  return tulisGlb(keluar, baru, kepingan);
}

const MODEL = {
  potted_plant_02: ["potted_plant_02_pot", "potted_plant_02_leaves"],
  potted_plant_04: ["potted_plant_04_pot", "potted_plant_04_plant", "potted_plant_04_dirt"],
  plastic_monobloc_chair_01: null,
  cardboard_box_01: null,
  plastic_crate_02: null,
  utility_box_01: null,
  exterior_aircon_unit: null,
  metal_trash_can: ["metal_trash_can_rust"],
  shrub_04: null,
  fern_02: ["fern_02_a", "fern_02_b"],
};
const TEKSTUR = [
  "asphalt_02",
  "leafy_grass",
  "concrete_pavement",
  "white_plaster_02",
  "pavement_02",
  "painted_plaster_wall",
  "clay_roof_tiles_02",
  "corrugated_iron",
];
const WATAK = [
  "Male_Adult_17",
  "Male_Adult_08",
  "Male_Adult_15",
  "Male_Adult_10",
  "Female_Adult_06",
  "Female_Adult_12",
  "Chef_Female_01",
];

const fail = (akar, ujian) =>
  readdirSync(akar, { recursive: true })
    .map((f) => join(akar, f))
    .find((f) => ujian(f.replaceAll("\\", "/")));

let jumlah = 0;
const kira = (n, s) => {
  jumlah += s;
  console.log(n, (s / 1024).toFixed(0), "KB");
};

for (const f of ["model", "tex", "kenderaan", "watak"]) rmSync(SASAR + f, { recursive: true, force: true });

await Promise.all([
  ...Object.entries(MODEL).map(async ([nama, nod]) => {
    const l = fail(
      `${SUMBER}polyhaven/model`,
      (f) => f.endsWith(`/${nama}/${nama}.gltf`) || f.endsWith(`/${nama}/${nama}_1k.gltf`),
    );
    const g = JSON.parse(readFileSync(l));
    const bin = g.buffers.map((b) => readFileSync(join(dirname(l), b.uri)));
    const view = (i) => {
      const v = g.bufferViews[i];
      return {
        data: bin[v.buffer].subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength),
        stride: v.byteStride,
      };
    };
    kira(
      nama,
      await padat(
        g,
        view,
        (i) => readFileSync(join(dirname(l), decodeURIComponent(g.images[i].uri))),
        nod,
        512,
        `sudut/aset/model/${nama}.glb`,
      ),
    );
  }),
  ...readdirSync(`${SUMBER}mint`)
    .filter((f) => f.endsWith(".glb"))
    .map(async (f) => {
      const { g, bin } = bacaGlb(`${SUMBER}mint/${f}`);
      const view = (i) => {
        const v = g.bufferViews[i];
        return { data: bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength), stride: v.byteStride };
      };
      kira(f, await padat(g, view, (i) => view(g.images[i].bufferView).data, null, 1024, `sudut/aset/kenderaan/${f}`));
    }),
  ...TEKSTUR.flatMap((t) =>
    ["Diffuse", "nor_gl", "arm"].map(async (j) => {
      const l = fail(`${SUMBER}polyhaven/tex`, (f) => f.includes(t) && new RegExp(`${j}[^/]*\\.jpg$`, "i").test(f));
      mkdirSync(`${SASAR}tex`, { recursive: true });
      const d = await sharp(l)
        .webp({ quality: j === "nor_gl" ? 84 : 80 })
        .toBuffer();
      writeFileSync(`${SASAR}tex/${t}_${j}.webp`, d);
      jumlah += d.length;
    }),
  ),
  ...WATAK.map(async (w) => {
    const { g, bin } = bacaGlb(`${SUMBER}rocketbox/isi/${w}.mid.glb`);
    const keping = [];
    let ofset = 0;
    const imejView = new Map(g.images.map((m) => [m.bufferView, m]));
    for (const [i, v] of g.bufferViews.entries()) {
      // Paparan mampat meshopt menyimpan kedudukan sebenar dalam sambungan
      const s = v.extensions?.EXT_meshopt_compression ?? v;
      let d = bin.subarray(s.byteOffset ?? 0, (s.byteOffset ?? 0) + s.byteLength);
      if (w === "Male_Adult_17" && imejView.get(i)?.name === "m022_body_color") {
        const { data, info } = await sharp(d).removeAlpha().raw().toBuffer({ resolveWithObject: true });
        // Tutup tulisan jenama kecil pada dada hoodie
        for (let y = 509; y < 532; y++)
          for (let x = 531; x < 578; x++) {
            const k = (y * info.width + x) * 3;
            if (data[k] > 40) data.set([24, 26, 27], k);
          }
        d = await sharp(data, { raw: info }).webp({ quality: 88 }).toBuffer();
      }
      s.byteOffset = ofset;
      s.byteLength = d.length;
      const isi = Buffer.concat([d, Buffer.alloc((4 - (d.length % 4)) % 4)]);
      keping.push(isi);
      ofset += isi.length;
    }
    kira(w, tulisGlb(`sudut/aset/watak/${w}.mid.glb`, g, keping));
  }),
]);

const KLIP = {
  male: ["idle", "walk", "sit_chair_idle", "phone_text"],
  female: ["idle", "idle_look_around", "walk", "work_table", "talk"],
};
for (const [j, klip] of Object.entries(KLIP)) {
  const f = `rocketbox-anims-${j}.glb`;
  const { g, bin } = bacaGlb(`${SUMBER}rocketbox/isi/${f}`);
  g.animations = g.animations.filter((a) => klip.includes(a.name));
  // Kekalkan akses dan paparan yang masih dirujuk sahaja
  const guna = new Set(g.animations.flatMap((a) => a.samplers.flatMap((s) => [s.input, s.output])));
  for (const m of g.meshes ?? [])
    for (const p of m.primitives)
      for (const i of [...Object.values(p.attributes), p.indices]) if (i !== undefined) guna.add(i);
  for (const s of g.skins ?? []) if (s.inverseBindMatrices !== undefined) guna.add(s.inverseBindMatrices);
  const petaA = new Map([...guna].map((i, k) => [i, k]));
  const akses = [...guna].map((i) => g.accessors[i]);
  const lihat = [...new Set(akses.map((a) => a.bufferView))];
  const keping = [];
  let ofset = 0;
  g.bufferViews = lihat.map((i) => {
    const v = g.bufferViews[i];
    const s = v.extensions?.EXT_meshopt_compression ?? v;
    const d = bin.subarray(s.byteOffset ?? 0, (s.byteOffset ?? 0) + s.byteLength);
    s.byteOffset = ofset;
    const isi = Buffer.concat([d, Buffer.alloc((4 - (d.length % 4)) % 4)]);
    keping.push(isi);
    ofset += isi.length;
    return v;
  });
  g.accessors = akses.map((a) => ({ ...a, bufferView: lihat.indexOf(a.bufferView) }));
  for (const a of g.animations)
    for (const s of a.samplers) Object.assign(s, { input: petaA.get(s.input), output: petaA.get(s.output) });
  for (const m of g.meshes ?? [])
    for (const p of m.primitives) {
      for (const k of Object.keys(p.attributes)) p.attributes[k] = petaA.get(p.attributes[k]);
      if (p.indices !== undefined) p.indices = petaA.get(p.indices);
    }
  for (const s of g.skins ?? [])
    if (s.inverseBindMatrices !== undefined) s.inverseBindMatrices = petaA.get(s.inverseBindMatrices);
  kira(f, tulisGlb(`sudut/aset/watak/${f}`, g, keping));
}
copyFileSync(`${SUMBER}rocketbox/isi/LICENSE-ROCKETBOX.md`, `sudut/aset/watak/LICENSE-ROCKETBOX.md`);
console.log("JUMLAH", (jumlah / 1048576).toFixed(1), "MB");
