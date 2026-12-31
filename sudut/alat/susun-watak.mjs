// node sudut/alat/susun-watak.mjs [--klip] [--orang] [--kepala]
// Bina watak dan klip gerak untuk permainan daripada Rocketbox (MIT) dan Quaternius UAL (CC0).
// Semua watak berkongsi satu rangka normal, jadi satu set klip setiap jantina mencukupi.
import sharp from "sharp";
import * as T from "three";
import { topengBadan, warnaKepala } from "./kepala.mjs";
import { TULANG, bacaGlb, penulis, pohon, rangka, sampel } from "./rangka.mjs";

const RB = "assets-src/r1/rocketbox/";
const UAL = "assets-src/quaternius/";
const SASAR = process.env.SASAR ?? "public/aset/orang/";
const buat = (n) => !process.argv.slice(2).length || process.argv.includes(`--${n}`);
const nyahsekata = (v) => v.map((x) => +x.toFixed(4));

/** Watak: [fail asal, jantina, julat warna kain yang boleh ditukar [hue min, hue maks, tepu min]] */
const ORANG = {
  "kurier-l": ["Male_Adult_17", "l", [205, 235, 0.55]],
  "kurier-p": ["Female_Adult_01", "p", [335, 360, 0.25]],
  dok: ["Construction_Male_08", "l"],
  "terima-l1": ["Male_Adult_16", "l"],
  "terima-l2": ["Male_Adult_01", "l"],
  "terima-l3": ["Male_Adult_20", "l"],
  "terima-p1": ["Female_Adult_06", "p", [40, 60, 0.25]],
  "terima-p2": ["Female_Adult_09", "p"],
  "terima-p3": ["Female_Adult_10", "p"],
  "chef-p": ["Chef_Female_01", "p"],
  "chef-l": ["Business_Male_07", "l"],
  "doktor-p": ["Medical_Female_02", "p"],
  "doktor-l": ["Medical_Male_03", "l"],
  "kerja-l": ["Construction_Male_05", "l"],
  "kerja-p": ["Construction_Female_01", "p"],
  "awam-l1": ["Male_Adult_10", "l", [345, 372, 0.4]],
  "awam-l2": ["Business_Male_06", "l"],
  "awam-l3": ["Male_Adult_11", "l"],
  "awam-l4": ["Wood_Male_01", "l"],
  "awam-l5": ["Business_Male_02", "l"],
  "awam-p1": ["Female_Adult_12", "p"],
  "awam-p2": ["Female_Adult_17", "p"],
  "awam-p3": ["Business_Female_01", "p"],
  "awam-p4": ["Female_Adult_05", "p"],
};

const KEPALA_SASAR = process.env.SASAR_KEPALA ?? "public/aset/kepala/";
/** Kepala yang boleh dipasang pada badan kurier (Pelan 027). Semua muka berkongsi susunan UV dan rangka. */
const KEPALA = {
  "l-kemas": ["Male_Adult_10", "l"],
  "l-cepak": ["Business_Male_06", "l"],
  "l-pacak": ["Male_Adult_08", "l"],
  "l-tegak": ["Business_Male_02", "l"],
  "l-jambul": ["Male_Adult_01", "l"],
  "p-lepas": ["Female_Adult_08", "p"],
  "p-bob": ["Female_Adult_05", "p"],
  "p-sanggul": ["Female_Adult_11", "p"],
  "p-poni": ["Female_Adult_12", "p"],
  "p-ekor": ["Female_Adult_01", "p"],
  "p-tudung": ["Female_Adult_06", "p"],
  kaca: ["Business_Female_02", "p"],
};
const BADAN = { l: "Male_Adult_17", p: "Female_Adult_01" };

const MORF = {
  kelip: ["AK_09_EyeBlinkLeft", "AK_10_EyeBlinkRight"],
  senyum: ["AK_44_MouthSmileLeft", "AK_45_MouthSmileRight"],
  muram: ["AK_30_MouthFrownLeft", "AK_31_MouthFrownRight", "AK_01_BrowDownLeft", "AK_02_BrowDownRight"],
  kening: ["AK_03_BrowInnerUp", "AK_04_BrowOuterUpLeft", "AK_05_BrowOuterUpRight"],
  a: ["AA_VI_10_aa"],
  o: ["AA_VI_13_O"],
  i: ["AA_VI_12_I"],
  m: ["AA_VI_01_PP"],
};

function hsv(r, g, b) {
  const x = Math.max(r, g, b);
  const d = x - Math.min(r, g, b);
  let h = d === 0 ? 0 : x === r ? ((g - b) / d) % 6 : x === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + 360) % 360;
  return [h, x ? d / x : 0, x / 255];
}

const gred = (x, a, b) => T.MathUtils.smoothstep(x, a, b);

/** Baca bucu sebuah primitif dalam ruang rehat (meter), bersama nama sendi dan beratnya. */
function rehat(glb, r, nod, pr) {
  const { g, mentah, nombor } = glb;
  const skin = g.skins[nod.skin];
  const ibm = nombor(skin.inverseBindMatrices);
  const M = skin.joints.map((j, k) => {
    const n = r.nama.get(r.nod[j]);
    if (!n) return null;
    return new T.Matrix4()
      .compose(...r.putaran.get(r.nod[j]), new T.Vector3(1, 1, 1))
      .multiply(new T.Matrix4().fromArray(ibm, k * 16));
  });
  const nama = skin.joints.map((j) => {
    let o = r.nod[j];
    while (o && !r.nama.has(o)) o = o.parent;
    return o ? r.nama.get(o) : "pelvis";
  });
  const a = pr.attributes;
  const [J, W] = [mentah(a.JOINTS_0), nombor(a.WEIGHTS_0)];
  // Pose rehat memutar setiap anggota sendiri, jadi matriksnya dicampur bagi setiap bucu.
  const matriks = new Map(skin.joints.map((j, k) => [r.nama.get(r.nod[j]), M[k]]));
  const bagi = (sendi, berat) => {
    const e = new Array(16).fill(0);
    const jumlah = berat.reduce((x, y) => x + y);
    for (const [k, n] of sendi.entries())
      for (let i = 0; i < 16; i++) e[i] += (matriks.get(n).elements[i] * berat[k]) / jumlah;
    return new T.Matrix4().fromArray(e);
  };
  const empat = [0, 1, 2, 3];
  const ke = (i) =>
    bagi(
      empat.map((k) => nama[J[i * 4 + k]]),
      empat.map((k) => W[i * 4 + k]),
    );
  return {
    ke,
    bagi,
    nama,
    P: nombor(a.POSITION),
    N: nombor(a.NORMAL),
    UV: nombor(a.TEXCOORD_0),
    J,
    W,
    I: mentah(pr.indices),
  };
}

/** Leher dan dada kepala asal kurier: menutup celah kolar di bawah kepala lain. Dikecutkan 4 mm ke dalam. */
function leherAsal(jantina) {
  const glb = bacaGlb(`${RB}semua/${BADAN[jantina]}.mid.glb`);
  const r = rangka(glb, "rb");
  for (const nod of glb.g.nodes) {
    if (nod.mesh === undefined) continue;
    for (const pr of glb.g.meshes[nod.mesh].primitives) {
      if (!/head/.test(glb.g.materials[pr.material].name)) continue;
      const { ke, nama, P, N, UV, J, W, I } = rehat(glb, r, nod, pr);
      const kepala = (i) => {
        let w = 0;
        for (let k = 0; k < 4; k++) if (!/^(spine|clavicle|shoulder)/.test(nama[J[i * 4 + k]])) w += W[i * 4 + k];
        return w;
      };
      const o = { p: [], n: [], uv: [], sendi: [], berat: [], indeks: [] };
      const peta = new Map();
      for (let i = 0; i < I.length; i += 3) {
        const t = [I[i], I[i + 1], I[i + 2]];
        if (!t.every((v) => kepala(v) < 0.93)) continue;
        for (const v of t) {
          if (!peta.has(v)) {
            peta.set(v, peta.size);
            const m = ke(v);
            const n = new T.Vector3()
              .fromArray(N, v * 3)
              .applyMatrix3(new T.Matrix3().getNormalMatrix(m))
              .normalize();
            const q = new T.Vector3()
              .fromArray(P, v * 3)
              .applyMatrix4(m)
              .addScaledVector(n, -0.004);
            o.p.push(...q.toArray());
            o.n.push(...n.toArray());
            // Bahagian dada kepala lain bukan kulit, jadi UV dada dimampatkan ke leher yang sama pada semua kepala.
            const [x, y] = [UV[v * 2], UV[v * 2 + 1]];
            const t = gred(y, 0.54, 0.62);
            o.uv.push(0.5 + (x - 0.5) * (1 - 0.78 * t), T.MathUtils.lerp(y, 0.625 + (y - 0.54) * 0.12, t));
            for (let k = 0; k < 4; k++) {
              o.sendi.push(nama[J[v * 4 + k]]);
              o.berat.push(Math.round(W[v * 4 + k] * 255));
            }
          }
          o.indeks.push(peta.get(v));
        }
      }
      return o;
    }
  }
  throw Error("Tiada leher");
}

const leher = {};

async function orang(nama, [fail, jantina, kain], kepala = false) {
  const glb = bacaGlb(`${RB}semua/${fail}.mid.glb`);
  const { g, mentah, nombor, imej } = glb;
  const r = rangka(glb, "rb");
  const p = penulis();
  p.jantina = jantina;
  p.nama = nama;
  const urutan = TULANG.filter(([n]) => r.kedudukan.has(n));
  const indeksTulang = new Map(urutan.map(([n], i) => [n, i]));
  for (const [n, induk] of urutan) {
    const t = r.kedudukan.get(n).clone();
    if (induk) t.sub(r.kedudukan.get(induk));
    p.g.nodes.push({ name: n, translation: nyahsekata(t.toArray()) });
    if (induk) {
      const i = p.g.nodes[indeksTulang.get(induk)];
      i.children ??= [];
      i.children.push(p.g.nodes.length - 1);
    } else p.g.scenes[0].nodes.push(p.g.nodes.length - 1);
  }

  // Setiap mesh asal mempunyai matriks ikat sendiri kerana julat kedudukannya dimampatkan berasingan.
  // Sendi muka yang tidak dianimasikan digabung dengan kepala.
  p.g.skins = [];
  const petaSkin = g.skins.map((skin) => {
    const ibm = nombor(skin.inverseBindMatrices);
    const M = new T.Matrix4();
    const ibmBaru = new Float32Array(urutan.length * 16);
    for (let i = 0; i < urutan.length; i++) M.identity().toArray(ibmBaru, i * 16);
    for (const [k, j] of skin.joints.entries()) {
      const n = r.nama.get(r.nod[j]);
      if (!n) continue;
      M.compose(...r.putaran.get(r.nod[j]), new T.Vector3(1, 1, 1)).multiply(new T.Matrix4().fromArray(ibm, k * 16));
      M.premultiply(new T.Matrix4().makeTranslation(r.kedudukan.get(n).clone().negate()));
      M.toArray(ibmBaru, indeksTulang.get(n) * 16);
    }
    p.g.skins.push({ joints: urutan.map((_, i) => i), inverseBindMatrices: p.akses(ibmBaru, "MAT4") });
    return skin.joints.map((j) => {
      let o = r.nod[j];
      while (o && !r.nama.has(o)) o = o.parent;
      return indeksTulang.get(o ? r.nama.get(o) : "pelvis");
    });
  });

  const petaBahan = new Map();
  p.g.materials = [];
  const bahan = async (i) => {
    if (petaBahan.has(i)) return petaBahan.get(i);
    const b = structuredClone(g.materials[i]);
    const badan = /body/.test(b.name);
    const lut = /BLEND|MASK/.test(b.alphaMode ?? "");
    let warna;
    const sumberImej = (t) => {
      const s = g.textures[t.index];
      return s.extensions?.EXT_texture_webp?.source ?? s.source;
    };
    const tekstur = async (t, px, q, ubah) => {
      if (!t) return undefined;
      const k = sumberImej(t);
      let d = sharp(imej(k)).resize(px, px, { fit: "inside", withoutEnlargement: true });
      if (ubah) d = await ubah(d);
      return { index: p.imej(await d.webp({ quality: q, alphaQuality: 90 }).toBuffer(), g.images[k].name) };
    };
    const kurier = nama.startsWith("kurier") || (kepala && !lut);
    const s = b.pbrMetallicRoughness;
    if (kepala && !badan && !lut) warna = await warnaKepala(nama, imej(sumberImej(s.baseColorTexture)));
    const cerah = [0, 0];
    const topeng = async (d) => {
      const { data, info } = await d.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      for (let k = 0; k < data.length; k += 4) {
        if (fail === "Male_Adult_17") {
          const [x, y] = [(k / 4) % info.width, Math.floor(k / 4 / info.width)];
          // Tutup tulisan jenama kecil pada dada hoodie
          if (y > 508 && y < 532 && x > 530 && x < 578 && data[k] > 40) data.set([24, 26, 27], k);
        }
        const [h, sat, v] = hsv(data[k], data[k + 1], data[k + 2]);
        const dalam = Math.min(gred(h, kain[0] - 8, kain[0]), 1 - gred(h, kain[1], kain[1] + 8));
        const dekat = Math.max(dalam, kain[1] > 360 ? 1 - gred(h, kain[1] - 360, kain[1] - 352) : 0);
        const w = dekat * gred(sat, kain[2] - 0.1, kain[2]) * gred(v, 0.03, 0.08);
        // Alfa 255 = warna asal, 64 = kain yang mengikut warna seragam. Alfa sifar dielakkan
        // kerana WebP membuang warna piksel yang lut sinar sepenuhnya.
        data[k + 3] = Math.round(255 - 191 * w);
        if (w > 0.9) {
          const lin = (c) => (c / 255) ** 2.2;
          cerah[0] += 0.2126 * lin(data[k]) + 0.7152 * lin(data[k + 1]) + 0.0722 * lin(data[k + 2]);
          cerah[1]++;
        }
      }
      return sharp(data, { raw: info });
    };
    const px = kurier ? 1024 : 768;
    const baru = {
      name: badan ? "badan" : lut ? "rambut" : "kepala",
      pbrMetallicRoughness: {
        metallicFactor: 0,
        roughnessFactor: s.roughnessFactor ?? 1,
        baseColorTexture: await tekstur(
          s.baseColorTexture,
          px,
          84,
          warna ? () => warna.gambar : badan && kain ? topeng : undefined,
        ),
        metallicRoughnessTexture: await tekstur(s.metallicRoughnessTexture, 512, 70),
      },
      normalTexture: await tekstur(b.normalTexture, kurier ? 1024 : 512, 82),
      ...(lut && { alphaMode: "MASK", alphaCutoff: 0.4, doubleSided: true }),
      // Slot oklusi membawa topeng: R kain tudung, G rambut, B mata dan mulut yang kekal asal.
      ...(warna && {
        occlusionTexture: { index: p.imej(await warna.topeng.webp({ quality: 88 }).toBuffer(), "topeng") },
        extras: { kulit: warna.kulit, rambut: warna.rambut },
      }),
      ...(badan && kain && { extras: { kain: +(cerah[0] / cerah[1]).toFixed(4) } }),
    };
    p.g.materials.push(baru);
    petaBahan.set(i, p.g.materials.length - 1);
    return p.g.materials.length - 1;
  };

  p.g.meshes = [];
  let segi = 0;
  for (const nod of g.nodes) {
    if (nod.mesh === undefined) continue;
    const m = g.meshes[nod.mesh];
    const namaMorf = m.extras?.targetNames ?? [];
    for (const pr of m.primitives) {
      const a = pr.attributes;
      const namaBahan = g.materials[pr.material].name;
      if (kepala && (nama === "kaca" ? !/glasses/.test(namaBahan) : /body/.test(namaBahan))) continue;
      // Kepala bertudung tidak memakai rumbai di tepi kain.
      if (kepala && nama === "p-tudung" && /opacity/.test(namaBahan)) continue;
      if (kepala && nama !== "kaca" && nama !== "p-ekor" && nama !== "p-tudung" && /head/.test(namaBahan)) {
        segi += await kepalaBerleher(p, glb, r, nod, pr, indeksTulang, petaSkin, bahan);
        continue;
      }
      const kedudukan = mentah(a.POSITION);
      const acP = g.accessors[a.POSITION];
      const J = Uint8Array.from(mentah(a.JOINTS_0), (v) => petaSkin[nod.skin][v]);
      const W = nombor(a.WEIGHTS_0);
      const berat = Uint8Array.from(W, (v) => Math.round(v * 255));
      const sasaran = [];
      const targetNames = [];
      const n = kedudukan.length / 3;
      const skalaP = acP.normalized ? 32767 : 1;
      if (pr.targets?.length)
        for (const [k, senarai] of Object.entries(MORF)) {
          const d = new Float32Array(n * 3);
          for (const s of senarai) {
            const i = namaMorf.indexOf(s);
            if (i < 0) continue;
            const v = nombor(pr.targets[i].POSITION);
            for (let q = 0; q < v.length; q++) d[q] += v[q];
          }
          if (!d.some((v) => Math.abs(v) > 1e-5)) continue;
          targetNames.push(k);
          sasaran.push({
            POSITION: p.akses(acP.normalized ? Int16Array.from(d, (v) => Math.round(v * skalaP)) : d, "VEC3", {
              normalized: !!acP.normalized,
            }),
          });
        }
      const indeks = mentah(pr.indices);
      segi += indeks.length / 3;
      const prim = {
        attributes: {
          POSITION: p.akses(kedudukan, "VEC3", { normalized: !!acP.normalized, minmax: true }),
          NORMAL: p.akses(mentah(a.NORMAL), "VEC3", { normalized: !!g.accessors[a.NORMAL].normalized }),
          TEXCOORD_0: p.akses(mentah(a.TEXCOORD_0), "VEC2", { normalized: !!g.accessors[a.TEXCOORD_0].normalized }),
          JOINTS_0: p.akses(J, "VEC4"),
          WEIGHTS_0: p.akses(berat, "VEC4", { normalized: true }),
        },
        indices: p.akses(indeks, "SCALAR", { indeks: true }),
        material: await bahan(pr.material),
        ...(sasaran.length && { targets: sasaran }),
      };
      p.g.meshes.push({
        name: p.g.materials[prim.material].name,
        primitives: [prim],
        ...(sasaran.length && { weights: targetNames.map(() => 0), extras: { targetNames } }),
      });
      p.g.nodes.push({ name: `kulit-${p.g.meshes.length}`, mesh: p.g.meshes.length - 1, skin: nod.skin });
      p.g.scenes[0].nodes.push(p.g.nodes.length - 1);
    }
  }
  p.g.scenes[0].extras = { jantina };
  const bait = p.tulis(`${kepala ? KEPALA_SASAR : SASAR}${nama}.glb`);
  console.log(nama.padEnd(10), fail.padEnd(22), `${segi} segi tiga`, `${(bait / 1024).toFixed(0)} KB`);
  return bait;
}

/** Kepala tanpa pengkuantuman, dicantum dengan leher asal kurier supaya kedua-duanya satu panggilan lukis. */
async function kepalaBerleher(p, glb, r, nod, pr, indeksTulang, petaSkin, bahan) {
  const { bagi, P, N, UV, J, W, I: semua } = rehat(glb, r, nod, pr);
  // Tindik `Female_Adult_12` memakai cakera kelabu dalam tekstur; ia bukan sebahagian daripada rupa yang dipilih.
  const tindik = (i) => UV[i * 2] > 0.29 && UV[i * 2] < 0.44 && UV[i * 2 + 1] > 0.78 && UV[i * 2 + 1] < 0.92;
  const I = p.nama === "p-poni" ? semua.filter((_, i) => !tindik(semua[i - (i % 3)])) : semua;
  const { g, nombor } = glb;
  const jantina = p.jantina;
  leher[jantina] ??= leherAsal(jantina);
  const L = leher[jantina];
  const n = P.length / 3;
  const jumlah = n + L.p.length / 3;
  const letak = new Float32Array(jumlah * 3);
  const normal = new Float32Array(jumlah * 3);
  letak.set(P);
  normal.set(N);
  for (let i = 0; i < L.p.length; i += 3) {
    const k = (i / 3) * 4;
    const balik = bagi(L.sendi.slice(k, k + 4), L.berat.slice(k, k + 4)).invert();
    const putar = new T.Matrix3().getNormalMatrix(balik);
    new T.Vector3()
      .fromArray(L.p, i)
      .applyMatrix4(balik)
      .toArray(letak, n * 3 + i);
    new T.Vector3()
      .fromArray(L.n, i)
      .applyMatrix3(putar)
      .normalize()
      .toArray(normal, n * 3 + i);
  }
  const sasaran = [];
  const targetNames = [];
  const morf = g.meshes[nod.mesh].extras?.targetNames ?? [];
  for (const [k, senarai] of Object.entries(MORF)) {
    const d = new Float32Array(jumlah * 3);
    for (const s of senarai) {
      const i = morf.indexOf(s);
      if (i < 0) continue;
      const v = nombor(pr.targets[i].POSITION);
      for (let q = 0; q < v.length; q++) d[q] += v[q];
    }
    if (!d.some((v) => Math.abs(v) > 1e-5)) continue;
    targetNames.push(k);
    // Anjakan kecil: 16 bit mencukupi dan jauh lebih mudah dimampatkan.
    sasaran.push({
      POSITION: p.akses(
        Int16Array.from(d, (v) => Math.round(v * 32767)),
        "VEC3",
        { normalized: true },
      ),
    });
  }
  const indeks = new Uint16Array(I.length + L.indeks.length);
  indeks.set(I);
  indeks.set(
    L.indeks.map((v) => v + n),
    I.length,
  );
  const prim = {
    attributes: {
      POSITION: p.akses(
        Float32Array.from(letak, (v) => Math.fround(Math.round(v * 65536) / 65536)),
        "VEC3",
        {
          minmax: true,
        },
      ),
      NORMAL: p.akses(
        Int8Array.from(normal, (v) => Math.round(v * 127)),
        "VEC3",
        { normalized: true },
      ),
      TEXCOORD_0: p.akses(
        Uint16Array.from([...UV, ...L.uv], (v) => Math.round(v * 65535)),
        "VEC2",
        {
          normalized: true,
        },
      ),
      JOINTS_0: p.akses(
        Uint8Array.from([...Array.from(J, (v) => petaSkin[nod.skin][v]), ...L.sendi.map((s) => indeksTulang.get(s))]),
        "VEC4",
      ),
      WEIGHTS_0: p.akses(Uint8Array.from([...Array.from(W, (v) => Math.round(v * 255)), ...L.berat]), "VEC4", {
        normalized: true,
      }),
    },
    indices: p.akses(indeks, "SCALAR", { indeks: true }),
    material: await bahan(pr.material),
    ...(sasaran.length && { targets: sasaran }),
  };
  p.g.meshes.push({
    name: "kepala",
    primitives: [prim],
    ...(sasaran.length && { weights: targetNames.map(() => 0), extras: { targetNames } }),
  });
  p.g.nodes.push({ name: `kulit-${p.g.meshes.length}`, mesh: p.g.meshes.length - 1, skin: nod.skin });
  p.g.scenes[0].nodes.push(p.g.nodes.length - 1);
  return indeks.length / 3;
}

/** Topeng kulit dan lengan bagi tekstur badan kurier. */
async function badanKurier(jantina) {
  const glb = bacaGlb(`${RB}semua/${BADAN[jantina]}.mid.glb`);
  const r = rangka(glb, "rb");
  for (const nod of glb.g.nodes) {
    if (nod.mesh === undefined) continue;
    for (const pr of glb.g.meshes[nod.mesh].primitives) {
      const b = glb.g.materials[pr.material];
      if (!/body/.test(b.name)) continue;
      const s = glb.g.textures[b.pbrMetallicRoughness.baseColorTexture.index];
      const gambar = glb.imej(s.extensions?.EXT_texture_webp?.source ?? s.source);
      const siku = [1, -1].map((k) => [r.kedudukan.get(`elbow${k}`), r.kedudukan.get(`wrist${k}`)]);
      return topengBadan(rehat(glb, r, nod, pr), siku, gambar, jantina, `${KEPALA_SASAR}badan-${jantina}`);
    }
  }
}

/**
 * IK kaki dalam rangka normal; `sasar` ialah pergelangan kaki dalam ruang dunia.
 * `lutut` [min, maks] ialah arah lutut ke luar dalam darjah. Kaki yang hampir lurus tidak mempunyai arah lutut yang
 * bermakna, jadi tanpa had ini lutut terpusing ke sisi, dan larian merapatkan kedua-dua paha.
 * `lutut` null: badan tidak tegak (jatuh, bangun), jadi arah lutut ialah hadapan paha itu sendiri, bukan hadapan dunia.
 */
function ikKaki(o, s, sasar, lutut) {
  const [a, b, c] = [`hip${s}`, `knee${s}`, `ankle${s}`].map((n) => o[n]);
  const dunia = (x) => x.getWorldPosition(new T.Vector3());
  const tapak = c.getWorldQuaternion(new T.Quaternion());
  const [A, B, C] = [dunia(a), dunia(b), dunia(c)];
  const [l1, l2] = [A.distanceTo(B), B.distanceTo(C)];
  const arah = sasar.clone().sub(A);
  const d = Math.min(arah.length(), (l1 + l2) * 0.9985);
  arah.normalize();
  const k = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - k * k));
  const kutub = B.clone().sub(A);
  if (lutut) {
    kutub.addScaledVector(arah, -kutub.dot(arah));
    // Lutut sentiasa ke hadapan walaupun kaki hampir lurus
    kutub.addScaledVector(new T.Vector3(0, 0, 1), 0.03);
    const [min, maks] = lutut.map(T.MathUtils.degToRad);
    const luar = T.MathUtils.clamp(Math.atan2(s * kutub.x, kutub.z), min, maks);
    kutub.set(s * Math.sin(luar), 0, Math.cos(luar));
  } else kutub.set(0, 0, 1).applyQuaternion(a.getWorldQuaternion(new T.Quaternion()));
  kutub.addScaledVector(arah, -kutub.dot(arah)).normalize();
  const lututBaru = A.clone().addScaledVector(arah, k).addScaledVector(kutub, h);
  const hujung = A.clone().addScaledVector(arah, d);
  const putar = (x, dari, ke) => {
    const q = new T.Quaternion().setFromUnitVectors(dari.normalize(), ke.normalize());
    const w = x.getWorldQuaternion(new T.Quaternion()).premultiply(q);
    x.quaternion.copy(x.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(w));
    x.updateMatrixWorld(true);
  };
  putar(a, B.sub(A), lututBaru.clone().sub(A));
  putar(b, dunia(c).sub(dunia(b)), hujung.sub(dunia(b)));
  c.quaternion.copy(b.getWorldQuaternion(new T.Quaternion()).invert().multiply(tapak));
  c.updateMatrixWorld(true);
}

/** Sudut lengan atas dalam rangka dada: `luar` menjauhi badan, `ayun` ke hadapan. */
function lenganAtas(o, s) {
  const ke = (n) => o[n].getWorldPosition(new T.Vector3());
  const u = ke(`elbow${s}`)
    .sub(ke(`shoulder${s}`))
    .normalize();
  return { u, luar: Math.atan2(s * u.x, -u.y), ayun: Math.atan2(u.z, -u.y) };
}

/** Ubah sudut lengan atas tanpa mengubah siku; `ubah` menerima dan memulangkan {luar, ayun} dalam radian. */
function betulLengan(o, s, ubah) {
  const { u, luar, ayun } = lenganAtas(o, s);
  const b = ubah({ luar, ayun });
  const ke = new T.Vector3(s * Math.tan(b.luar), -1, Math.tan(b.ayun)).normalize();
  const x = o[`shoulder${s}`];
  const w = x.getWorldQuaternion(new T.Quaternion()).premultiply(new T.Quaternion().setFromUnitVectors(u, ke));
  x.quaternion.copy(x.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(w));
  x.updateMatrixWorld(true);
}

/** Pusing lengan pada paksinya supaya siku membengkok ke hadapan dan sedikit ke dalam, bukan ke sisi. */
function sikuKeDepan(o, s, dalam) {
  const ke = (n) => o[n].getWorldPosition(new T.Vector3());
  const E = ke(`elbow${s}`);
  const u = E.clone()
    .sub(ke(`shoulder${s}`))
    .normalize();
  const rata = (v) => v.addScaledVector(u, -v.dot(u)).normalize();
  const kini = rata(ke(`wrist${s}`).sub(E));
  const mahu = rata(new T.Vector3(-s * dalam, 0, 1));
  const x = o[`shoulder${s}`];
  const w = x.getWorldQuaternion(new T.Quaternion()).premultiply(new T.Quaternion().setFromUnitVectors(kini, mahu));
  x.quaternion.copy(x.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(w));
  x.updateMatrixWorld(true);
}

/** Lengkung berkala melalui titik [fasa, nilai] (Hermite dengan kecerunan Catmull-Rom). */
function lengkung(titik) {
  const n = titik.length;
  const di = (i) => {
    const k = Math.floor(i / n);
    const [p, v] = titik[i - k * n];
    return [p + k, v];
  };
  const cerun = (i) => (di(i + 1)[1] - di(i - 1)[1]) / (di(i + 1)[0] - di(i - 1)[0]);
  return (fasa) => {
    const p = fasa - Math.floor(fasa);
    let i = n - 1;
    while (i > 0 && titik[i][0] > p) i--;
    const [[p0, v0], [p1, v1]] = [di(i), di(i + 1)];
    const h = p1 - p0;
    const t = (p - p0) / h;
    const [t2, t3] = [t * t, t * t * t];
    return (
      (2 * t3 - 3 * t2 + 1) * v0 +
      (t3 - 2 * t2 + t) * h * cerun(i) +
      (3 * t2 - 2 * t3) * v1 +
      (t3 - t2) * h * cerun(i + 1)
    );
  };
}

/**
 * Kaki pelari mengikut lengkung sendi larian santai manusia, dalam darjah; fasa 0 ialah tapak menyentuh tanah.
 * Klip sumber berlari dengan lutut 52° hingga 73° semasa memijak, tumit terangkat dan betis tergantung di belakang.
 */
const LARIAN = {
  /** Jari kaki ke luar (darjah), termasuk bentuk kaki rangka itu sendiri. */
  luar: 6,
  tempoh: 0.74,
  tengah: 0.13,
  puncak: 0.38,
  /** Pecahan kitaran sebelah kaki memijak. */
  pijak: 0.3,
  /** Jarak satu kitaran (m) bagi kaki sepanjang 0.85 m. */
  langkah: 3.05,
  lambung: 0.034,
  /** Pinggul direndahkan supaya lutut tidak terkunci lurus semasa mendarat dan menolak (m). */
  rendah: 0.018,
  paha: lengkung([
    [0, 28],
    [0.07, 25],
    [0.13, 17],
    [0.2, 0],
    [0.25, -12],
    [0.3, -22],
    [0.36, -23],
    [0.45, 0],
    [0.55, 32],
    [0.65, 56],
    [0.73, 64],
    [0.81, 58],
    [0.91, 40],
  ]),
  lutut: lengkung([
    [0, 16],
    [0.06, 34],
    [0.13, 46],
    [0.2, 35],
    [0.25, 25],
    [0.3, 20],
    [0.36, 40],
    [0.43, 74],
    [0.5, 101],
    [0.57, 112],
    [0.65, 106],
    [0.75, 82],
    [0.85, 46],
    [0.93, 20],
  ]),
  /** Tapak berbanding rata: positif bermakna jari terangkat. */
  tapak: lengkung([
    [0, 7],
    [0.045, 0],
    [0.09, 0],
    [0.15, -2],
    [0.2, -13],
    [0.25, -34],
    [0.29, -54],
    [0.35, -72],
    [0.42, -88],
    [0.5, -90],
    [0.57, -74],
    [0.65, -44],
    [0.75, -12],
    [0.85, 6],
    [0.93, 13],
  ]),
};

/**
 * Berjalan mengikut lengkung sendi manusia pada 1.4 m/s: lutut menyerap sedikit semasa mendarat, hampir lurus di tengah
 * pijakan, dan membengkok 60° semasa mengayun. Rakaman sumber mengekalkan lutut 33° sepanjang pijakan (mencangkung).
 */
const JALAN = {
  berjalan: true,
  luar: 7,
  goyang: 0.008,
  tempoh: 1.02,
  tengah: 0.3,
  puncak: 0.3,
  pijak: 0.62,
  langkah: 1.42,
  lambung: 0.017,
  rendah: 0.002,
  paha: lengkung([
    [0, 21],
    [0.1, 16],
    [0.2, 7],
    [0.3, -2],
    [0.4, -12],
    [0.5, -17],
    [0.56, -15],
    [0.62, -6],
    [0.7, 11],
    [0.78, 21],
    [0.86, 25],
    [0.94, 23],
  ]),
  lutut: lengkung([
    [0, 4],
    [0.06, 11],
    [0.13, 16],
    [0.21, 13],
    [0.3, 8],
    [0.4, 6],
    [0.5, 13],
    [0.56, 25],
    [0.62, 41],
    [0.68, 55],
    [0.74, 60],
    [0.8, 52],
    [0.87, 30],
    [0.94, 9],
  ]),
  tapak: lengkung([
    [0, 19],
    [0.04, 10],
    [0.09, 0],
    [0.2, 0],
    [0.33, 0],
    [0.42, -7],
    [0.5, -22],
    [0.56, -40],
    [0.62, -58],
    [0.68, -60],
    [0.75, -40],
    [0.82, -14],
    [0.9, 9],
    [0.96, 18],
  ]),
};

/** Lelaki melangkah selebar pinggul: jari kaki lebih terbuka dan berat badan beralih ke atas kaki yang memijak. */
const JALAN_LELAKI = { ...JALAN, luar: 11, goyang: 0.02 };

/** Sasaran kaki kiri (`s` = 1) atau kanan pada fasa larian; ketinggian pinggul sudah termasuk lambungan. */
function langkahSendi(G, kedudukan) {
  const v = (n) => kedudukan.get(n);
  const [l1, l2] = [v("hip1").distanceTo(v("knee1")), v("knee1").distanceTo(v("ankle1"))];
  const hujung = v("toe1").clone().sub(v("ankle1"));
  const rad = T.MathUtils.degToRad;
  const langkah = (G.langkah * (l1 + l2)) / 0.85;
  const putarTapak = (p) =>
    new T.Vector3(0, hujung.y, hujung.z).applyAxisAngle(new T.Vector3(1, 0, 0), -rad(G.tapak(p)));
  const fk = (p) => {
    const paha = rad(G.paha(p));
    const betis = paha - rad(G.lutut(p));
    return { z: l1 * Math.sin(paha) + l2 * Math.sin(betis), y: -l1 * Math.cos(paha) - l2 * Math.cos(betis) };
  };
  // Berlari: pinggul paling tinggi semasa kedua-dua kaki di udara. Berjalan: paling tinggi di atas kaki yang memijak.
  const TENGAH = G.tengah;
  const tinggi = (p) =>
    v("ankle1").y -
    fk(TENGAH).y -
    G.rendah +
    G.lambung * (Math.cos(4 * Math.PI * (p - G.puncak)) - Math.cos(4 * Math.PI * (TENGAH - G.puncak)));
  const zTengah = fk(TENGAH).z + putarTapak(TENGAH).z;
  /** Tapak yang memijak bergerak lurus ke belakang; tumit menyentuh dahulu, kemudian badan berguling di atas jari. */
  const pijak = (p) => {
    const t = putarTapak(p);
    const jari = zTengah - langkah * (p - TENGAH);
    if (G.tapak(p) > 0) {
      const tumit = new T.Vector3(0, -v("ankle1").y, -0.05);
      const guling = tumit.clone().applyAxisAngle(new T.Vector3(1, 0, 0), -rad(G.tapak(p)));
      return { z: jari - hujung.z + tumit.z - guling.z, y: -guling.y };
    }
    return { z: jari - t.z, y: v("toe1").y - t.y };
  };
  const beza = (p) => {
    const [a, b] = [pijak(p), fk(p)];
    return { z: a.z - b.z, y: a.y - b.y - tinggi(p) };
  };
  const [lepas, sentuh] = [beza(G.pijak), beza(0)];
  return {
    langkah,
    tinggi,
    beza: [lepas, sentuh],
    sasar(fasa) {
      const p = fasa - Math.floor(fasa);
      if (p <= G.pijak) return pijak(p);
      const { z, y } = fk(p);
      const t = T.MathUtils.smootherstep(p, G.pijak + (1 - G.pijak) * 0.35, 1);
      const u = 1 - T.MathUtils.smootherstep(p, G.pijak, G.pijak + (1 - G.pijak) * 0.43);
      return { z: z + lepas.z * u + sentuh.z * t, y: y + tinggi(p) + lepas.y * u + sentuh.y * t };
    },
    putar: (p, s) =>
      new T.Quaternion()
        .setFromAxisAngle(new T.Vector3(0, 1, 0), s * (rad(G.luar) - Math.atan2(hujung.x, hujung.z)))
        .multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -rad(G.tapak(p)))),
    /** Jari kekal rata di tanah semasa tumit terangkat. */
    jari: (p) => {
      const x = p - Math.floor(p);
      const t = x < G.pijak ? 1 : 1 - T.MathUtils.smoothstep(x, G.pijak, G.pijak + 0.1);
      return new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), rad(Math.min(0, G.tapak(x)) * 0.6 * t));
    },
  };
}

// nama: [sumber, klip, pilihan]; `rentang` memanjangkan langkah, `mula` membuang permulaan (s), `had` memendekkan gelung panjang (s),
// `lutut` had arah lutut ke luar (darjah), `angkat` menaikkan pinggul (m) supaya kaki tidak mencangkung,
// `luas` merenggangkan tapak kaki (m),
// `buka` menjauhkan lengan atas dari badan (darjah),
// `lengan` [tengah, julat] ayunan lengan atas dalam darjah, sama bagi kedua-dua belah,
// `rapat` nisbah siku terbuka yang dikekalkan, `mula` bersama `potong` membuang permulaan sebelum badan tercampak
const KLIP = (j) => ({
  diam: ["rb", "idle"],
  toleh: ["rb", "idle_look_around"],
  jalan: [
    "rb",
    "walk",
    j === "l"
      ? { sendi: JALAN_LELAKI, luas: 0.022, lutut: [6, 14], tegak: -0.03, lengan: [-2, 19], buka: 5 }
      : { sendi: JALAN, luas: -0.006, tegak: -0.05, lengan: [-3, 13] },
  ],
  santai: ["rb", "stroll"],
  duduk: ["rb", "sit_chair_idle", { had: 12 }],
  cakap: ["rb", "talk", { had: 14 }],
  dengar: ["rb", "listen", { had: 12 }],
  lambai: ["rb", "wave"],
  telefon: ["rb", "phone_talk", { had: 12 }],
  mesej: ["rb", "phone_text", { had: 12 }],
  minum: ["rb", "drink", { had: 12 }],
  ketuk: ["rb", "knock_door", { mula: j === "l" ? 2.45 : 0, had: 3.4 }],
  lari: ["ual1", "Jog_Fwd_Loop", { sendi: LARIAN, tegak: 0.22, rapat: 0.3, lutut: [6, 11], luas: 0.02 }],
  silang: ["ual2", "Idle_FoldArms_Loop"],
  // Bangun dibina dahulu: hujung klip jatuh mendarat pada pose terbaringnya, supaya kaki tidak tergantung di udara.
  bangun: ["ual2", "LayToIdle", { lutut: null }],
  jatuh: ["ual1", "Death01", { potong: 1.2, mula: 0.3, undur: 0.92, lutut: null, susul: ["bangun", 0.4] }],
});

function klip(j) {
  const s = j === "l" ? "male" : "female";
  const sumber = {
    rb: bacaGlb(`${RB}isi/rocketbox-anims-${s}.glb`),
    ual1: bacaGlb(`${UAL}animation-library/Universal Animation Library[Standard]/Unreal-Godot/UAL1_Standard_RM.glb`),
    ual2: bacaGlb(`${UAL}animation-library-2/extracted/Unreal-Godot/UAL2_Standard.glb`),
  };
  const rig = Object.fromEntries(Object.entries(sumber).map(([k, g]) => [k, rangka(g, k === "rb" ? "rb" : "ual")]));
  const sasaran = rig.rb.kedudukan;
  const o = pohon(sasaran);
  const p = penulis();
  p.g.extensionsUsed = p.g.extensionsUsed.filter((e) => e !== "KHR_mesh_quantization");
  p.g.extensionsRequired = ["EXT_meshopt_compression"];
  p.g.animations = [];
  const nodIndeks = new Map();
  for (const [n] of TULANG) {
    if (!sasaran.has(n)) continue;
    nodIndeks.set(n, p.g.nodes.length);
    p.g.scenes[0].nodes.push(p.g.nodes.length);
    p.g.nodes.push({ name: n, translation: nyahsekata(sasaran.get(n).toArray()) });
  }
  // GLTFLoader tidak menyalin extras animasi, jadi maklumat klip disimpan pada adegan
  const maklumat = {};
  const awal = {};
  p.g.scenes[0].extras = { klip: maklumat };
  const kaki = (k) => k.get("hip1").y - k.get("ankle1").y;
  for (const [nama, [sum, asal, pil = {}]] of Object.entries(KLIP(j))) {
    const g = sumber[sum];
    const r = rig[sum];
    const a = g.g.animations.find((x) => x.name === asal);
    if (!a) throw Error(`${asal} tiada`);
    const k = sampel(g, r, a);
    let { n, tempoh } = k;
    const pelari = pil.sendi ? langkahSendi(pil.sendi, sasaran) : null;
    if (pelari) {
      // Badan dan lengan klip asal disampel semula pada tempoh larian sebenar.
      const m = 31;
      const asalN = n;
      // Fasa 0 ialah tumit kiri mendarat: sumber digeser ke bingkai pergelangan kiri paling hadapan.
      const pohonAsal = pohon(r.kedudukan);
      const hadapan = Array.from({ length: n - 1 }, (_, f) => {
        for (const [b, x] of Object.entries(pohonAsal)) if (k.q[b]) x.quaternion.copy(k.q[b][f]);
        pohonAsal.pelvis.updateMatrixWorld(true);
        const z = (b) => pohonAsal[b].getWorldPosition(new T.Vector3()).z;
        return z("ankle1") - z("ankle-1");
      });
      const geser = pil.sendi.berjalan ? hadapan.indexOf(Math.max(...hadapan)) / (n - 1) : 0;
      if (sum === "rb") {
        const jauh = k.pinggul[n - 1].z - k.pinggul[0].z;
        for (const [f, v] of k.pinggul.entries()) v.z -= (jauh * f) / (n - 1);
      }
      const ambil = (senarai, campur) =>
        Array.from({ length: m }, (_, f) => {
          const x = (((f / (m - 1) + geser) % 1) + (geser === 0 && f === m - 1 ? 1 : 0)) * (n - 1);
          const i = Math.min(n - 2, Math.floor(x));
          return campur(senarai[i].clone(), senarai[i + 1], x - i);
        });
      for (const b of Object.keys(k.q)) k.q[b] = ambil(k.q[b], (x, y, t) => x.slerp(y, t));
      for (const b of ["pinggul", "punca"]) if (k[b]?.length === asalN) k[b] = ambil(k[b], (x, y, t) => x.lerp(y, t));
      n = m;
      tempoh = pil.sendi.tempoh;
    }
    const nisbah = kaki(sasaran) / kaki(r.kedudukan);
    // Anjakan akar dibuang; kelajuannya disimpan supaya permainan boleh memadankan langkah
    const jalan = (f) => (sum === "rb" ? k.pinggul[f] : k.punca[f]);
    const maju = jalan(n - 1).z - jalan(0).z;
    const bergerak = /jalan|santai|lari/.test(nama);
    const rentang = pil.rentang ?? 1;
    const sumberPohon = pohon(r.kedudukan);
    const pinggulAsal = r.kedudukan.get("pelvis");
    const pinggulBaru = sasaran.get("pelvis");
    const gerak = [];
    const kakiSasar = [];
    let lebih = 0;
    for (let f = 0; f < n; f++) {
      const alih = bergerak ? (maju * f) / (n - 1) : 0;
      const pel = k.pinggul[f].clone();
      pel.z -= alih;
      const d = pel.clone().sub(pinggulAsal).multiplyScalar(nisbah);
      d.z *= rentang;
      gerak.push(pinggulBaru.clone().add(d));
      for (const [b, x] of Object.entries(sumberPohon)) if (k.q[b]) x.quaternion.copy(k.q[b][f]);
      sumberPohon.pelvis.position.copy(pel);
      sumberPohon.pelvis.updateMatrixWorld(true);
      kakiSasar.push(
        [1, -1].map((s) => {
          const t = sumberPohon[`ankle${s}`].getWorldPosition(new T.Vector3());
          t.x = t.x * nisbah + s * (pil.luas ?? 0);
          t.y = sasaran.get("ankle1").y + (t.y - r.kedudukan.get("ankle1").y) * nisbah;
          t.z *= nisbah * rentang;
          return t;
        }),
      );
    }
    if (pelari) {
      const tinggiPinggul = sasaran.get("pelvis").y - sasaran.get("hip1").y;
      for (let f = 0; f < n; f++) {
        const p = f / (n - 1);
        gerak[f].y = pelari.tinggi(p) + tinggiPinggul;
        gerak[f].z = pinggulBaru.z;
        gerak[f].x += (pil.sendi.goyang ?? 0) * Math.cos(2 * Math.PI * (p - pil.sendi.tengah));
        for (const [i, s] of [1, -1].entries()) {
          const t = pelari.sasar(p + i / 2);
          kakiSasar[f][i].set(
            s * (Math.abs(sasaran.get("hip1").x) + (pil.luas ?? 0)),
            t.y,
            sasaran.get("hip1").z + t.z,
          );
        }
      }
    }
    // Potong ekor yang tidak bergerak, dan buang undurannya: permainan sendiri menggerakkan badan yang tercampak
    if (pil.potong) {
      n = Math.round(pil.potong * 30) + 1;
      tempoh = pil.potong;
      for (let f = 0; f < n; f++) {
        const maju = pil.undur * gred(f, Math.round((pil.mula ?? 0) * 30), n - 1);
        gerak[f].z += maju;
        for (const t of kakiSasar[f]) t.z += maju;
      }
      gerak.length = kakiSasar.length = n;
    }
    // Lambungan badan dikurangkan sekitar purata; kaki kekal pada laluannya melalui IK
    const purataY = gerak.reduce((t, v) => t + v.y, 0) / n;
    if (pil.lambung) for (const v of gerak) v.y = purataY + (v.y - purataY) * pil.lambung;
    if (pil.angkat) for (const v of gerak) v.y += pil.angkat;
    const tegak = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -(pil.tegak ?? 0) / 3);
    const pose = (f, turun) => {
      for (const [b, x] of Object.entries(o))
        if (k.q[b]) x.quaternion.copy(k.q[b][f]);
        else x.quaternion.identity();
      if (pil.tegak) for (const b of ["spine0", "spine", "spine2"]) o[b].quaternion.multiply(tegak);
      if (pil.tegak) o.head.quaternion.multiply(tegak.clone().invert());
      o.pelvis.position.copy(gerak[f]);
      o.pelvis.position.y -= turun;
      o.pelvis.updateMatrixWorld(true);
    };
    if (!pelari && (bergerak || sum !== "rb")) {
      const panjang = sasaran.get("hip1").y - sasaran.get("ankle1").y;
      for (let f = 0; f < n; f++) {
        pose(f, 0);
        for (const [i, s] of [1, -1].entries()) {
          const h = o[`hip${s}`].getWorldPosition(new T.Vector3());
          const t = kakiSasar[f][i];
          const datar = Math.hypot(t.x - h.x, t.z - h.z);
          const capai = Math.sqrt(Math.max(0, (panjang * 0.9985) ** 2 - datar ** 2));
          lebih = Math.max(lebih, h.y - t.y - capai);
        }
      }
      lebih = Math.min(lebih, 0.05);
    }
    const ayunAsal = [1, -1].map((s) => {
      if (!pil.lengan) return null;
      const v = Array.from({ length: n }, (_, f) => {
        pose(f, 0);
        return lenganAtas(o, s).ayun;
      });
      const [a, b] = [Math.min(...v), Math.max(...v)];
      return { tengah: (a + b) / 2, julat: (b - a) / 2 };
    });
    const q = Object.fromEntries([...nodIndeks.keys()].map((b) => [b, []]));
    const hujung = [[], []];
    for (let f = 0; f < n; f++) {
      pose(f, lebih);
      if (bergerak || sum !== "rb")
        for (const [i, s] of [1, -1].entries()) {
          ikKaki(o, s, kakiSasar[f][i], pil.lutut === undefined ? [0, 8] : pil.lutut);
          if (!pelari) continue;
          const p = f / (n - 1) + i / 2;
          const induk = o[`knee${s}`].getWorldQuaternion(new T.Quaternion()).invert();
          o[`ankle${s}`].quaternion.copy(induk.multiply(pelari.putar(p, s)));
          o[`toe${s}`].quaternion.copy(pelari.jari(p));
          o[`ankle${s}`].updateMatrixWorld(true);
        }
      for (const [i, s] of [1, -1].entries()) {
        if (pil.rapat)
          betulLengan(o, s, ({ luar, ayun }) => ({ ayun: ayun * 0.8, luar: 0.12 + (luar - 0.12) * pil.rapat }));
        if (pil.rapat) sikuKeDepan(o, s, 0.18);
        const asal = ayunAsal[i];
        if (asal)
          betulLengan(o, s, ({ luar, ayun }) => {
            const [tengah, julat] = pil.lengan.map(T.MathUtils.degToRad);
            return {
              luar: luar + T.MathUtils.degToRad(pil.buka ?? 0),
              ayun: tengah + ((ayun - asal.tengah) / asal.julat) * julat,
            };
          });
      }
      for (const [i, s] of [1, -1].entries()) hujung[i].push(o[`toe${s}`].getWorldPosition(new T.Vector3()));
      for (const b of nodIndeks.keys()) q[b].push(o[b].quaternion.clone());
      gerak[f] = o.pelvis.position.clone();
    }
    // Buang permulaan yang tidak bergerak supaya aksi berlaku sebaik klip dimainkan
    if (pil.mula) {
      const m = Math.round(pil.mula * 30);
      for (const b of nodIndeks.keys()) q[b].splice(0, m);
      gerak.splice(0, m);
      n -= m;
      tempoh = (n - 1) / 30;
    }
    awal[nama] = {
      q: Object.fromEntries(Object.entries(q).map(([b, v]) => [b, v[0].clone()])),
      gerak: gerak[0].clone(),
    };
    if (pil.susul) {
      const { q: ke, gerak: letak } = awal[pil.susul[0]];
      const c = Math.round(pil.susul[1] * 30);
      for (let f = n - c; f < n; f++) {
        const w = gred(f, n - 1 - c, n - 1);
        for (const b of nodIndeks.keys()) q[b][f].slerp(ke[b], w);
        gerak[f].lerp(letak, w);
      }
    }
    // Potong gelung panjang: hujungnya dicampur kembali kepada permulaan dalam 0.8 s
    if (pil.had && tempoh > pil.had) {
      const m = Math.round(pil.had * 30) + 1;
      const c = 24;
      for (let i = 0; i < c; i++) {
        const w = gred(i, 0, c - 1);
        const f = m - c + i;
        for (const b of nodIndeks.keys()) q[b][f].slerp(q[b][0], w);
        gerak[f].lerp(gerak[0], w);
      }
      n = m;
      tempoh = (m - 1) / 30;
    }
    const masa = p.akses(
      Float32Array.from({ length: n }, (_, f) => (tempoh * f) / (n - 1)),
      "SCALAR",
      { minmax: true },
    );
    const tetap = p.akses(Float32Array.of(0), "SCALAR", { minmax: true });
    const anim = { name: nama, channels: [], samplers: [] };
    const trek = (b, path, input, output) => {
      anim.samplers.push({ input, output, interpolation: "LINEAR" });
      anim.channels.push({ sampler: anim.samplers.length - 1, target: { node: nodIndeks.get(b), path } });
    };
    trek(
      "pelvis",
      "translation",
      masa,
      p.akses(Float32Array.from(gerak.slice(0, n).flatMap((v) => v.toArray())), "VEC3"),
    );
    for (const [b, senarai] of Object.entries(q)) {
      if (!k.q[b] && !(pelari ? /hip|knee|ankle|toe/ : /hip|knee|ankle/).test(b)) continue;
      const v = senarai.slice(0, n);
      for (let f = 1; f < n; f++) if (v[f].dot(v[f - 1]) < 0) v[f].set(-v[f].x, -v[f].y, -v[f].z, -v[f].w);
      const diam = v.every((x) => Math.abs(x.dot(v[0])) > 0.999998);
      const isi = Int16Array.from(
        (diam ? [v[0]] : v).flatMap((x) => x.toArray()),
        (x) => Math.round(x * 32767),
      );
      trek(b, "rotation", diam ? tetap : masa, p.akses(isi, "VEC4", { normalized: true }));
    }
    const laju = bergerak && (pelari || maju) ? (pelari?.langkah ?? maju * nisbah * rentang) / tempoh : 0;
    // Fasa apabila kaki kiri paling hadapan, supaya jalan dan lari boleh dicampur seiring
    let fasa = 0;
    if (bergerak)
      for (let f = 0; f < n; f++)
        if (kakiSasar[f][0].z > kakiSasar[Math.round(fasa * (n - 1))][0].z) fasa = f / (n - 1);
    // Tempoh bebola kaki memijak (pecahan klip): bergerak ke belakang selaju badan dan rapat dengan tanah
    const pijak = hujung.map((h) => {
      if (!bergerak) return [0, 1];
      const lantai = Math.min(...h.map((v) => v.y));
      const kena = h.slice(0, -1).map((v, f) => {
        const vz = ((h[f + 1].z - v.z) * (n - 1)) / tempoh;
        return v.y - lantai < 0.035 && Math.abs(vz + laju) < laju * 0.3;
      });
      const m = kena.length;
      let baik = [0, 0];
      for (let a = 0; a < m; a++) {
        if (!kena[a] || kena[(a + m - 1) % m]) continue;
        let b = 0;
        while (b < m && kena[(a + b) % m]) b++;
        if (b > baik[1]) baik = [a, b];
      }
      return [+(baik[0] / m).toFixed(3), +((baik[0] + baik[1]) / m).toFixed(3)];
    });
    maklumat[nama] = { pijak, fasa: +fasa.toFixed(3), laju: +laju.toFixed(3) };
    p.g.animations.push(anim);
    console.log(
      j,
      nama.padEnd(9),
      asal.padEnd(20),
      `${tempoh.toFixed(2)} s`,
      `${laju.toFixed(2)} m/s`,
      `pinggul -${(lebih * 100).toFixed(1)} cm`,
      bergerak ? `fasa ${fasa.toFixed(2)} pijak ${pijak.join(" | ")}` : "",
    );
  }
  const bait = p.tulis(`${SASAR}gerak-${j}.glb`);
  console.log(`gerak-${j}`, `${(bait / 1024).toFixed(0)} KB`);
  return bait;
}

let jumlah = 0;
if (buat("klip")) for (const j of ["l", "p"]) jumlah += klip(j);
if (buat("orang")) for (const x of Object.entries(ORANG)) jumlah += await orang(...x);
if (buat("kepala")) {
  for (const j of ["l", "p"]) jumlah += await badanKurier(j);
  for (const [n, x] of Object.entries(KEPALA)) jumlah += await orang(n, x, true);
}
console.log("JUMLAH", (jumlah / 1048576).toFixed(1), "MB");
