import * as THREE from "three";
import { pemuatGltf } from "./barang.js";

// Model penuh R1; permainan memakai versi ringan dalam public/aset/orang.
const MODEL = import.meta.glob("./aset/watak/*.glb", { query: "?url", import: "default", eager: true });

const klipSet = {};
const V = () => new THREE.Vector3();
const Q = () => new THREE.Quaternion();

/** Buang anjakan ke hadapan supaya kelajuan dikawal oleh permainan. */
function setempat(klip) {
  const t = klip.tracks.find((k) => k.name.endsWith("Pelvis.position"));
  if (!t || !/walk|stroll/.test(klip.name)) return klip;
  const n = t.times.length;
  const v = t.values;
  for (const k of [0, 2]) {
    const beza = v[(n - 1) * 3 + k] - v[k];
    for (let i = 0; i < n; i++) v[i * 3 + k] -= beza * (t.times[i] / t.times[n - 1]);
  }
  return klip;
}

async function klip(jantina) {
  klipSet[jantina] ??= pemuatGltf
    .loadAsync(MODEL[`./aset/watak/rocketbox-anims-${jantina}.glb`])
    .then((g) => Object.fromEntries(g.animations.map((c) => [c.name, setempat(c)])));
  return klipSet[jantina];
}

export class Watak {
  static async muat(nama, jantina, scene) {
    const [g, klipKlip] = await Promise.all([
      pemuatGltf.loadAsync(MODEL[`./aset/watak/${nama}.mid.glb`]),
      klip(jantina),
    ]);
    return new Watak(g.scene, klipKlip, scene);
  }
  constructor(akar, klipKlip, scene) {
    this.akar = new THREE.Group();
    this.akar.add(akar);
    this.tulang = {};
    this.morf = [];
    akar.traverse((o) => {
      if (o.isBone) this.tulang[o.name.replace("Bip01_", "")] = o;
      if (!o.isMesh) return;
      o.castShadow = o.receiveShadow = true;
      o.frustumCulled = false;
      o.material.envMapIntensity = 1;
      o.material.roughness = Math.max(o.material.roughness, 0.7);
      const kelip = Object.entries(o.morphTargetDictionary ?? {}).filter(([k]) => /blink|eyes?_?clos/i.test(k));
      if (kelip.length) this.morf.push([o, kelip.map(([, i]) => i)]);
    });
    this.pengadun = new THREE.AnimationMixer(akar);
    this.aksi = {};
    for (const [n, c] of Object.entries(klipKlip)) this.aksi[n] = this.pengadun.clipAction(c);
    this.semasa = null;
    this.kelip = Math.random() * 4;
    scene.add(this.akar);
  }
  main(nama, pudar = 0.28, kadar = 1) {
    const a = this.aksi[nama];
    a.timeScale = kadar;
    if (this.semasa === a) return a;
    a.reset().setEffectiveWeight(1).play();
    if (this.semasa) a.crossFadeFrom(this.semasa, pudar, false);
    this.semasa = a;
    return a;
  }
  kemas(dt) {
    this.pengadun.update(dt);
    this.kelip -= dt;
    if (this.kelip < 0) this.kelip = 2.2 + Math.random() * 3.6;
    const w = this.kelip < 0.16 ? Math.sin((this.kelip / 0.16) * Math.PI) : 0;
    for (const [o, senarai] of this.morf) for (const i of senarai) o.morphTargetInfluences[i] = w;
  }
}

const [a1, b1, c1, d1, e1, f1] = [V(), V(), V(), V(), V(), V()];
const [q1, q2, q3] = [Q(), Q(), Q()];

/** Putar tulang dalam ruang dunia dengan putaran tambahan `dq`. */
export function putarDunia(tulang, dq) {
  tulang.getWorldQuaternion(q2);
  tulang.parent.getWorldQuaternion(q3);
  tulang.quaternion.copy(q3.invert().multiply(q1.copy(dq).multiply(q2)));
  tulang.updateWorldMatrix(false, true);
}

/** IK dua tulang. `kutub` ialah arah lutut atau siku membengkok (dunia). */
export function ik(atas, tengah, hujung, sasaran, kutub, berat = 1) {
  if (berat <= 0) return;
  atas.updateWorldMatrix(true, true);
  const A = a1.setFromMatrixPosition(atas.matrixWorld);
  const B = b1.setFromMatrixPosition(tengah.matrixWorld);
  const C = c1.setFromMatrixPosition(hujung.matrixWorld);
  const T = d1.copy(C).lerp(sasaran, berat);
  const l1 = A.distanceTo(B);
  const l2 = B.distanceTo(C);
  const arah = e1.copy(T).sub(A);
  const d = THREE.MathUtils.clamp(arah.length(), Math.abs(l1 - l2) + 0.01, (l1 + l2) * 0.998);
  arah.normalize();
  const k = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - k * k));
  // Kutub dicampur dengan bengkok asal supaya peralihan tidak melompat
  const asal = f1.copy(B).sub(A).addScaledVector(arah, -f1.dot(arah)).normalize();
  const p = asal.multiplyScalar(1 - berat).addScaledVector(kutub, berat);
  p.addScaledVector(arah, -p.dot(arah)).normalize();
  const sikuBaru = p.multiplyScalar(h).addScaledVector(arah, k).add(A);
  const hujungBaru = arah.multiplyScalar(d).add(A);
  const dq = Q();
  dq.setFromUnitVectors(B.clone().sub(A).normalize(), sikuBaru.clone().sub(A).normalize());
  putarDunia(atas, dq);
  B.setFromMatrixPosition(tengah.matrixWorld);
  C.setFromMatrixPosition(hujung.matrixWorld);
  dq.setFromUnitVectors(C.clone().sub(B).normalize(), hujungBaru.clone().sub(B).normalize());
  putarDunia(tengah, dq);
}

/** Tetapkan orientasi dunia sesuatu tulang dengan berat. */
export function hadap(tulang, qDunia, berat = 1) {
  if (berat <= 0) return;
  tulang.parent.getWorldQuaternion(q3);
  const setempatQ = q3.invert().multiply(q1.copy(qDunia));
  tulang.quaternion.slerp(setempatQ, berat);
  tulang.updateWorldMatrix(false, true);
}

/** Orientasi dunia daripada paksi X (sepanjang tulang) dan paksi Z yang dikehendaki. */
export function paksi(x, z) {
  const X = x.clone().normalize();
  const Y = z.clone().cross(X).normalize();
  const Z = X.clone().cross(Y);
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
}
