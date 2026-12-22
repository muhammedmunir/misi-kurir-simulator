// Baca GLB dan normalkan rangka: semua rig mendapat nama tulang dan pose rehat yang sama
// (lengan lurus ke bawah, paksi setiap tulang sejajar dengan dunia), jadi klip boleh ditukar antara rig.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { MeshoptEncoder } from "meshoptimizer";
import * as T from "three";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);

const JENIS = {
  5120: Int8Array,
  5121: Uint8Array,
  5122: Int16Array,
  5123: Uint16Array,
  5125: Uint32Array,
  5126: Float32Array,
};
const HAD = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 };
const BIL = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

export function bacaGlb(laluan) {
  const b = readFileSync(laluan);
  const n = b.readUInt32LE(12);
  const g = JSON.parse(b.subarray(20, 20 + n));
  const bin = b.subarray(28 + n);
  const simpan = new Map();
  const view = (i) => {
    if (simpan.has(i)) return simpan.get(i);
    const v = g.bufferViews[i];
    const s = v.extensions?.EXT_meshopt_compression;
    let d;
    if (s) {
      d = new Uint8Array(s.count * s.byteStride);
      MeshoptDecoder.decodeGltfBuffer(
        d,
        s.count,
        s.byteStride,
        bin.subarray(s.byteOffset ?? 0, (s.byteOffset ?? 0) + s.byteLength),
        s.mode,
        s.filter,
      );
    } else d = Uint8Array.from(bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength));
    const r = { d, langkah: s?.byteStride ?? v.byteStride };
    simpan.set(i, r);
    return r;
  };
  /** Nilai mentah sebuah aksesor, padat, dalam jenis asalnya. */
  const mentah = (i) => {
    const a = g.accessors[i];
    const J = JENIS[a.componentType];
    const lebar = BIL[a.type];
    const o = new J(a.count * lebar);
    if (a.bufferView === undefined) return o;
    const { d, langkah } = view(a.bufferView);
    const s = langkah && a.type !== "SCALAR" ? langkah : lebar * J.BYTES_PER_ELEMENT;
    const dv = new DataView(d.buffer, d.byteOffset, d.byteLength);
    const baca = {
      5120: "getInt8",
      5121: "getUint8",
      5122: "getInt16",
      5123: "getUint16",
      5125: "getUint32",
      5126: "getFloat32",
    }[a.componentType];
    for (let k = 0; k < a.count; k++)
      for (let c = 0; c < lebar; c++)
        o[k * lebar + c] = dv[baca]((a.byteOffset ?? 0) + k * s + c * J.BYTES_PER_ELEMENT, true);
    return o;
  };
  const nombor = (i) => {
    const a = g.accessors[i];
    const m = mentah(i);
    return a.normalized ? Float32Array.from(m, (v) => Math.max(-1, v / HAD[a.componentType])) : Float32Array.from(m);
  };
  const imej = (i) => {
    const v = g.bufferViews[g.images[i].bufferView];
    return bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength);
  };
  return { g, mentah, nombor, imej };
}

/** Penulis GLB kecil: paparan bucu, indeks dan trek dimampatkan dengan meshopt. */
export function penulis() {
  const g = {
    asset: { version: "2.0", generator: "misi-kurir susun-watak" },
    scene: 0,
    scenes: [{ nodes: [] }],
    nodes: [],
    accessors: [],
    bufferViews: [],
    buffers: [],
    extensionsUsed: ["EXT_meshopt_compression", "KHR_mesh_quantization"],
    extensionsRequired: ["EXT_meshopt_compression", "KHR_mesh_quantization"],
  };
  const keping = [];
  let ofset = 0;
  let asal = 0;
  const tolak = (d) => {
    const mula = ofset;
    keping.push(
      Buffer.concat([Buffer.from(d.buffer, d.byteOffset, d.byteLength), Buffer.alloc((4 - (d.byteLength % 4)) % 4)]),
    );
    ofset += keping.at(-1).length;
    return mula;
  };
  /** `isi` padat; lebar baris dibulatkan kepada gandaan empat bait. */
  const akses = (isi, type, { normalized = false, indeks = false, minmax = false } = {}) => {
    const lebar = BIL[type];
    const J = isi.constructor;
    const count = isi.length / lebar;
    const componentType = +Object.keys(JENIS).find((k) => JENIS[k] === J);
    const baris = lebar * J.BYTES_PER_ELEMENT;
    const langkah = indeks ? baris : Math.ceil(baris / 4) * 4;
    const d = new Uint8Array(langkah * count);
    const sumber = new Uint8Array(isi.buffer, isi.byteOffset, isi.byteLength);
    for (let i = 0; i < count; i++) d.set(sumber.subarray(i * baris, (i + 1) * baris), i * langkah);
    const mode = indeks ? "TRIANGLES" : "ATTRIBUTES";
    const mampat = MeshoptEncoder.encodeGltfBuffer(d, count, langkah, mode);
    const byteOffset = tolak(mampat);
    g.bufferViews.push({
      buffer: 1,
      byteOffset: asal,
      byteLength: d.length,
      ...(!indeks && { byteStride: langkah }),
      extensions: {
        EXT_meshopt_compression: { buffer: 0, byteOffset, byteLength: mampat.length, byteStride: langkah, count, mode },
      },
    });
    asal += Math.ceil(d.length / 4) * 4;
    const a = { bufferView: g.bufferViews.length - 1, componentType, count, type };
    if (normalized) a.normalized = true;
    if (minmax) {
      a.min = Array.from({ length: lebar }, (_, c) => Math.min(...isi.filter((_, i) => i % lebar === c)));
      a.max = Array.from({ length: lebar }, (_, c) => Math.max(...isi.filter((_, i) => i % lebar === c)));
    }
    g.accessors.push(a);
    return g.accessors.length - 1;
  };
  const imej = (d, nama) => {
    g.images ??= [];
    g.textures ??= [];
    if (!g.extensionsUsed.includes("EXT_texture_webp")) g.extensionsUsed.push("EXT_texture_webp");
    const byteOffset = tolak(new Uint8Array(d));
    g.bufferViews.push({ buffer: 0, byteOffset, byteLength: d.length });
    g.images.push({ name: nama, mimeType: "image/webp", bufferView: g.bufferViews.length - 1 });
    g.textures.push({ extensions: { EXT_texture_webp: { source: g.images.length - 1 } } });
    return g.textures.length - 1;
  };
  const tulis = (laluan) => {
    const bin = Buffer.concat(keping);
    g.buffers = [
      { byteLength: bin.length },
      { byteLength: asal, extensions: { EXT_meshopt_compression: { fallback: true } } },
    ];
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
  };
  return { g, akses, imej, tulis };
}

// [nama, induk, Rocketbox, Quaternius UAL]
export const TULANG = [
  ["pelvis", null, "Pelvis", "pelvis"],
  ["spine0", "pelvis", "Spine", "spine_01"],
  ["spine", "spine0", "Spine1", "spine_02"],
  ["spine2", "spine", "Spine2", "spine_03"],
  ["neck", "spine2", "Neck", "neck_01"],
  ["head", "neck", "Head", "Head"],
];
for (const [s, R, U] of [
  [1, "L", "l"],
  [-1, "R", "r"],
]) {
  TULANG.push(
    [`eye${s}`, "head", `${R}Eye`, null],
    [`clavicle${s}`, "spine2", `${R} Clavicle`, `clavicle_${U}`],
    [`shoulder${s}`, `clavicle${s}`, `${R} UpperArm`, `upperarm_${U}`],
    [`elbow${s}`, `shoulder${s}`, `${R} Forearm`, `lowerarm_${U}`],
    [`wrist${s}`, `elbow${s}`, `${R} Hand`, `hand_${U}`],
  );
  for (const [i, u] of ["thumb", "index", "middle", "ring", "pinky"].entries())
    for (let k = 0; k < 3; k++)
      TULANG.push([
        `jari${i}${"abc"[k]}${s}`,
        k ? `jari${i}${"abc"[k - 1]}${s}` : `wrist${s}`,
        `${R} Finger${i}${k || ""}`,
        `${u}_0${k + 1}_${U}`,
      ]);
  TULANG.push(
    [`hip${s}`, "pelvis", `${R} Thigh`, `thigh_${U}`],
    [`knee${s}`, `hip${s}`, `${R} Calf`, `calf_${U}`],
    [`ankle${s}`, `knee${s}`, `${R} Foot`, `foot_${U}`],
    [`toe${s}`, `ankle${s}`, `${R} Toe0`, `ball_${U}`],
  );
}
const INDUK = new Map(TULANG.map(([n, p]) => [n, p]));
const BAWAH = new T.Vector3(0, -1, 0);

/** Bina rangka normal daripada GLB. `rehat[nama]` = putaran dunia pose rehat; `kedudukan` = sendi dalam pose rehat. */
export function rangka({ g }, jenis) {
  const nod = g.nodes.map((n) => {
    const o = new T.Object3D();
    o.name = n.name;
    if (n.translation) o.position.fromArray(n.translation);
    if (n.rotation) o.quaternion.fromArray(n.rotation).normalize();
    if (n.scale) o.scale.fromArray(n.scale);
    return o;
  });
  g.nodes.forEach((n, i) => {
    for (const c of n.children ?? []) nod[i].add(nod[c]);
  });
  const akar =
    nod[g.scenes[0].nodes.find((i) => nod[i].getObjectByProperty("name", jenis === "ual" ? "pelvis" : "Bip01 Pelvis"))];
  akar.updateMatrixWorld(true);
  const cari = new Map(nod.map((o) => [o.name, o]));
  const asal = new Map();
  for (const [n, , r, u] of TULANG) {
    const o =
      cari.get(jenis === "ual" ? u : `Bip01 ${r}`) ?? cari.get(`Bip01 ${r}`.replace(/ ([LR]) Finger/, " $1 Finger"));
    if (o) asal.set(n, o);
  }
  const W = (n) => asal.get(n).getWorldQuaternion(new T.Quaternion());
  const P = (n) => asal.get(n).getWorldPosition(new T.Vector3());
  // Putaran tambahan daripada pose ikat kepada pose rehat
  const dq = new Map(TULANG.map(([n]) => [n, new T.Quaternion()]));
  const lurus = (n, dari, ke, warisi) => {
    const arah = P(ke).sub(P(dari)).normalize().applyQuaternion(warisi);
    return new T.Quaternion().setFromUnitVectors(arah, BAWAH).multiply(warisi);
  };
  for (const s of [1, -1]) {
    const bahu = lurus("shoulder", `shoulder${s}`, `elbow${s}`, new T.Quaternion());
    const siku = lurus("elbow", `elbow${s}`, `wrist${s}`, bahu);
    let tangan = lurus("wrist", `wrist${s}`, `jari2a${s}`, siku);
    // Tapak tangan menghala ke badan: jari telunjuk di hadapan, kelingking di belakang
    const lintang = P(`jari1a${s}`)
      .sub(P(`jari4a${s}`))
      .applyQuaternion(tangan);
    const pulas = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), -Math.atan2(lintang.x, lintang.z));
    tangan = pulas.clone().multiply(tangan);
    dq.set(`shoulder${s}`, bahu).set(`elbow${s}`, siku).set(`wrist${s}`, tangan);
    for (let i = 0; i < 5; i++) {
      let w = tangan;
      for (const [k, huruf] of ["a", "b", "c"].entries()) {
        const n = `jari${i}${huruf}${s}`;
        if (!asal.has(n)) continue;
        if (i > 0 && k < 2 && asal.has(`jari${i}${"abc"[k + 1]}${s}`))
          w = lurus("jari", n, `jari${i}${"abc"[k + 1]}${s}`, w);
        dq.set(n, w);
      }
    }
    const paha = lurus("hip", `hip${s}`, `knee${s}`, new T.Quaternion());
    dq.set(`hip${s}`, paha).set(`knee${s}`, lurus("knee", `knee${s}`, `ankle${s}`, paha));
  }
  const rehat = new Map();
  for (const n of asal.keys()) rehat.set(n, dq.get(n).clone().multiply(W(n)));
  // Kedudukan sendi dalam pose rehat mengikut hierarki asal
  const nama = new Map([...asal].map(([n, o]) => [o, n]));
  const kedudukan = new Map();
  const putaran = new Map();
  const letak = (o, p, q) => {
    const n = nama.get(o);
    const pos = o === akar ? P0(o) : o.position.clone().applyQuaternion(q).add(p);
    const rot = n
      ? rehat.get(n)
      : o === akar
        ? o.getWorldQuaternion(new T.Quaternion())
        : q.clone().multiply(o.quaternion);
    if (n) kedudukan.set(n, pos);
    putaran.set(o, [pos, rot]);
    for (const c of o.children) letak(c, pos, rot);
  };
  const P0 = (o) => o.getWorldPosition(new T.Vector3());
  letak(akar, new T.Vector3(), new T.Quaternion());
  return { nod, akar, asal, nama, rehat, kedudukan, putaran };
}

/** Rangka normal sebagai pohon Object3D untuk kinematik. */
export function pohon(kedudukan) {
  const o = {};
  for (const [n, p] of TULANG) {
    if (!kedudukan.has(n)) continue;
    o[n] = new T.Object3D();
    o[n].name = n;
    o[n].position.copy(kedudukan.get(n));
    if (p) {
      o[n].position.sub(kedudukan.get(p));
      o[p].add(o[n]);
    }
  }
  return o;
}

/** Sampel satu klip kepada putaran setempat rangka normal. */
export function sampel(glb, r, klip, fps = 30) {
  const { g, nombor } = glb;
  const trek = klip.channels
    .filter((c) => c.target.path !== "scale" && c.target.path !== "weights")
    .map((c) => {
      const s = klip.samplers[c.sampler];
      return {
        o: r.nod[c.target.node],
        jalan: c.target.path,
        t: nombor(s.input),
        v: nombor(s.output),
        langkah: s.interpolation === "STEP",
      };
    });
  const tempoh = Math.max(...trek.map((k) => k.t.at(-1)));
  const n = Math.max(2, Math.round(tempoh * fps) + 1);
  const q = {};
  for (const nama of r.asal.keys()) q[nama] = [];
  const pinggul = [];
  const punca = [];
  const [a, b] = [new T.Quaternion(), new T.Quaternion()];
  const [u, w] = [new T.Vector3(), new T.Vector3()];
  for (let f = 0; f < n; f++) {
    const t = (tempoh * f) / (n - 1);
    for (const k of trek) {
      let i = 0;
      while (i < k.t.length - 2 && k.t[i + 1] <= t) i++;
      const j = Math.min(i + 1, k.t.length - 1);
      const x = k.langkah || i === j ? 0 : T.MathUtils.clamp((t - k.t[i]) / (k.t[j] - k.t[i] || 1), 0, 1);
      if (k.jalan === "rotation")
        k.o.quaternion.copy(
          a
            .fromArray(k.v, i * 4)
            .normalize()
            .slerp(b.fromArray(k.v, j * 4).normalize(), x),
        );
      else k.o.position.copy(u.fromArray(k.v, i * 3).lerp(w.fromArray(k.v, j * 3), x));
    }
    r.akar.updateMatrixWorld(true);
    const dunia = {};
    for (const [nama, o] of r.asal) {
      dunia[nama] = o.getWorldQuaternion(new T.Quaternion()).multiply(r.rehat.get(nama).clone().invert());
      const induk = INDUK.get(nama);
      q[nama].push(induk ? dunia[induk].clone().invert().multiply(dunia[nama]) : dunia[nama]);
    }
    pinggul.push(r.asal.get("pelvis").getWorldPosition(new T.Vector3()));
    const root = r.nod.find((o) => o.name === "root");
    punca.push(root ? root.getWorldPosition(new T.Vector3()) : new T.Vector3());
  }
  void g;
  return { tempoh, n, q, pinggul, punca };
}
