// node sudut/alat/susun-watak.mjs [--klip] [--orang]
// Bina watak dan klip gerak untuk permainan daripada Rocketbox (MIT) dan Quaternius UAL (CC0).
// Semua watak berkongsi satu rangka normal, jadi satu set klip setiap jantina mencukupi.
import sharp from "sharp";
import * as T from "three";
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

async function orang(nama, [fail, jantina, kain]) {
  const glb = bacaGlb(`${RB}semua/${fail}.mid.glb`);
  const { g, mentah, nombor, imej } = glb;
  const r = rangka(glb, "rb");
  const p = penulis();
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
    const tekstur = async (t, px, q, ubah) => {
      if (!t) return undefined;
      const s = g.textures[t.index];
      const k = s.extensions?.EXT_texture_webp?.source ?? s.source;
      let d = sharp(imej(k)).resize(px, px, { fit: "inside", withoutEnlargement: true });
      if (ubah) d = await ubah(d);
      return { index: p.imej(await d.webp({ quality: q, alphaQuality: 90 }).toBuffer(), g.images[k].name) };
    };
    const kurier = nama.startsWith("kurier");
    const s = b.pbrMetallicRoughness;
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
    const lut = /BLEND|MASK/.test(b.alphaMode ?? "");
    const px = kurier ? 1024 : 768;
    const baru = {
      name: badan ? "badan" : lut ? "rambut" : "kepala",
      pbrMetallicRoughness: {
        metallicFactor: 0,
        roughnessFactor: s.roughnessFactor ?? 1,
        baseColorTexture: await tekstur(s.baseColorTexture, px, 84, badan && kain ? topeng : undefined),
        metallicRoughnessTexture: await tekstur(s.metallicRoughnessTexture, 512, 70),
      },
      normalTexture: await tekstur(b.normalTexture, kurier ? 1024 : 512, 82),
      ...(lut && { alphaMode: "MASK", alphaCutoff: 0.4, doubleSided: true }),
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
  const bait = p.tulis(`${SASAR}${nama}.glb`);
  console.log(nama.padEnd(10), fail.padEnd(22), `${segi} segi tiga`, `${(bait / 1024).toFixed(0)} KB`);
  return bait;
}

/**
 * IK kaki dalam rangka normal; `sasar` ialah pergelangan kaki dalam ruang dunia.
 * `lutut` [min, maks] ialah arah lutut ke luar dalam darjah. Kaki yang hampir lurus tidak mempunyai arah lutut yang
 * bermakna, jadi tanpa had ini lutut terpusing ke sisi, dan larian merapatkan kedua-dua paha.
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
  kutub.addScaledVector(arah, -kutub.dot(arah));
  // Lutut sentiasa ke hadapan walaupun kaki hampir lurus
  kutub.addScaledVector(new T.Vector3(0, 0, 1), 0.03);
  const [min, maks] = lutut.map(T.MathUtils.degToRad);
  const luar = T.MathUtils.clamp(Math.atan2(s * kutub.x, kutub.z), min, maks);
  kutub.set(s * Math.sin(luar), 0, Math.cos(luar));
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

// nama: [sumber, klip, pilihan]; `rentang` memanjangkan langkah, `mula` membuang permulaan (s), `had` memendekkan gelung panjang (s),
// `lutut` had arah lutut ke luar (darjah), `angkat` menaikkan pinggul (m) supaya kaki tidak mencangkung,
// `luas` merenggangkan tapak kaki (m),
// `rapat` nisbah siku terbuka yang dikekalkan, `ayun` [gandaan, anjakan ke hadapan (rad)]
const KLIP = (j) => ({
  diam: ["rb", "idle"],
  toleh: ["rb", "idle_look_around"],
  jalan: ["rb", "walk", { rentang: j === "l" ? 1.2 : 1.05, ayun: j === "l" ? [1.2, 0.12] : [1, 0.04] }],
  santai: ["rb", "stroll"],
  duduk: ["rb", "sit_chair_idle", { had: 12 }],
  cakap: ["rb", "talk", { had: 14 }],
  dengar: ["rb", "listen", { had: 12 }],
  lambai: ["rb", "wave"],
  telefon: ["rb", "phone_talk", { had: 12 }],
  mesej: ["rb", "phone_text", { had: 12 }],
  minum: ["rb", "drink", { had: 12 }],
  ketuk: ["rb", "knock_door", { mula: j === "l" ? 2.45 : 0, had: 3.4 }],
  lari: [
    "ual1",
    "Jog_Fwd_Loop",
    { rentang: 0.7, lambung: 0.55, tegak: 0.3, rapat: 0.3, lutut: [6, 11], angkat: 0.035, luas: 0.014 },
  ],
  silang: ["ual2", "Idle_FoldArms_Loop"],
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
  p.g.scenes[0].extras = { klip: maklumat };
  const kaki = (k) => k.get("hip1").y - k.get("ankle1").y;
  for (const [nama, [sum, asal, pil = {}]] of Object.entries(KLIP(j))) {
    const g = sumber[sum];
    const r = rig[sum];
    const a = g.g.animations.find((x) => x.name === asal);
    if (!a) throw Error(`${asal} tiada`);
    const k = sampel(g, r, a);
    let { n, tempoh } = k;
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
    if (bergerak || sum !== "rb") {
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
    const purataAyun = [1, -1].map((s) => {
      let t = 0;
      if (pil.ayun)
        for (let f = 0; f < n; f++) {
          pose(f, 0);
          t += lenganAtas(o, s).ayun / n;
        }
      return t;
    });
    const q = Object.fromEntries([...nodIndeks.keys()].map((b) => [b, []]));
    const hujung = [[], []];
    for (let f = 0; f < n; f++) {
      pose(f, lebih);
      if (bergerak || sum !== "rb")
        for (const [i, s] of [1, -1].entries()) ikKaki(o, s, kakiSasar[f][i], pil.lutut ?? [0, 8]);
      for (const [i, s] of [1, -1].entries()) {
        if (pil.rapat)
          betulLengan(o, s, ({ luar, ayun }) => ({ ayun: ayun * 0.8, luar: 0.12 + (luar - 0.12) * pil.rapat }));
        if (pil.rapat) sikuKeDepan(o, s, 0.18);
        if (pil.ayun)
          betulLengan(o, s, ({ luar, ayun }) => ({
            luar,
            ayun: purataAyun[i] + (ayun - purataAyun[i]) * pil.ayun[0] + pil.ayun[1],
          }));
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
      if (!k.q[b] && !/hip|knee|ankle/.test(b)) continue;
      const v = senarai.slice(0, n);
      for (let f = 1; f < n; f++) if (v[f].dot(v[f - 1]) < 0) v[f].set(-v[f].x, -v[f].y, -v[f].z, -v[f].w);
      const diam = v.every((x) => Math.abs(x.dot(v[0])) > 0.999998);
      const isi = Int16Array.from(
        (diam ? [v[0]] : v).flatMap((x) => x.toArray()),
        (x) => Math.round(x * 32767),
      );
      trek(b, "rotation", diam ? tetap : masa, p.akses(isi, "VEC4", { normalized: true }));
    }
    const laju = bergerak && maju ? (maju * nisbah * rentang) / tempoh : 0;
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
console.log("JUMLAH", (jumlah / 1048576).toFixed(1), "MB");
