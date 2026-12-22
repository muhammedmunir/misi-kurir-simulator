import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { kanvas } from "./bahan.js";
import { pemuatGltf } from "./barang.js";

const MODEL = import.meta.glob("./aset/kenderaan/*.glb", { query: "?url", import: "default", eager: true });

async function mint(nama) {
  const g = await pemuatGltf.loadAsync(MODEL[`./aset/kenderaan/${nama}.glb`]);
  let m;
  g.scene.updateMatrixWorld(true);
  g.scene.traverse((o) => {
    if (o.isMesh) m = o;
  });
  m.geometry.applyMatrix4(m.matrixWorld);
  m.position.set(0, 0, 0);
  m.rotation.set(0, 0, 0);
  m.scale.setScalar(1);
  m.removeFromParent();
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** Letak model statik di atas tanah dengan ukuran sebenar. */
export async function letak(scene, nama, skala, [x, y, z], rotY, ubah) {
  const m = await mint(nama);
  m.geometry.computeBoundingBox();
  m.scale.setScalar(skala);
  m.position.set(0, -m.geometry.boundingBox.min.y * skala, 0);
  const g = new THREE.Group();
  g.add(m);
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  ubah?.(m, g);
  scene.add(g);
  return g;
}

const S = 0.92;
const DASAR = 0.645;
const HAB = { depan: [0, -0.333, 0.647], belakang: [0, -0.34, -0.647] };
/** Paksi fork: garis dari hab hadapan ke kepala stereng. */
const paksiZ = (y) => 0.647 - 0.345 * (y + 0.333);

export async function buatMotor(scene) {
  const asal = await mint("red-commuter-motorcycle");
  const g = asal.geometry.toNonIndexed();
  const p = g.attributes.position;
  const depan = [];
  const badan = [];
  for (let i = 0; i < p.count; i += 3) {
    const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3;
    const z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
    const stereng = y < -0.02 ? z > 0.33 : y > 0.44 ? z > 0.1 : z > paksiZ(y) - 0.055;
    (stereng ? depan : badan).push(i, i + 1, i + 2);
  }
  const potong = (idx) => {
    const h = new THREE.BufferGeometry();
    for (const [n, a] of Object.entries(g.attributes)) {
      const c = new a.array.constructor(idx.length * a.itemSize);
      idx.forEach((v, i) => {
        for (let k = 0; k < a.itemSize; k++) c[i * a.itemSize + k] = a.array[v * a.itemSize + k];
      });
      h.setAttribute(n, new THREE.BufferAttribute(c, a.itemSize, a.normalized));
    }
    const m = new THREE.Mesh(h, asal.material);
    m.castShadow = m.receiveShadow = true;
    return m;
  };
  asal.material.envMapIntensity = 1.5;

  const akar = new THREE.Group();
  const condong = new THREE.Group();
  const isi = new THREE.Group();
  isi.scale.setScalar(S);
  isi.position.y = DASAR * S;
  condong.add(isi);
  akar.add(condong);
  isi.add(potong(badan));

  // Kumpulan stereng berputar pada paksi fork
  const kepala = new THREE.Group();
  const yk = 0.4;
  kepala.position.set(0, yk, paksiZ(yk));
  const cond = Math.atan(0.345);
  kepala.rotation.x = -cond;
  const pusing = new THREE.Group();
  kepala.add(pusing);
  const balik = new THREE.Group();
  balik.rotation.x = cond;
  balik.position.copy(new THREE.Vector3(0, -yk, -paksiZ(yk)).applyAxisAngle(new THREE.Vector3(1, 0, 0), cond));
  balik.add(potong(depan));
  pusing.add(balik);
  isi.add(kepala);

  // Jejari roda berpusing di dalam rim asal
  const jejari = new THREE.CylinderGeometry(0.0028, 0.0028, 0.2, 5).translate(0, 0.115, 0);
  const krom = new THREE.MeshStandardMaterial({ color: "#d5d7da", metalness: 1, roughness: 0.22 });
  const roda = [];
  for (const [n, induk] of [
    ["depan", balik],
    ["belakang", isi],
  ]) {
    const w = new THREE.Group();
    w.position.set(...HAB[n]);
    const im = new THREE.InstancedMesh(jejari, krom, 32);
    const o = new THREE.Object3D();
    for (let i = 0; i < 32; i++) {
      o.rotation.set((i / 32) * Math.PI * 2 + (i % 4 < 2 ? 0.12 : -0.12), 0, i % 2 ? 0.1 : -0.1);
      o.position.set(i % 2 ? 0.022 : -0.022, 0, 0);
      o.updateMatrix();
      im.setMatrixAt(i, o.matrix);
    }
    im.castShadow = true;
    w.add(im);
    induk.add(w);
    roda.push(w);
  }

  // Kotak penghantaran kuning dengan tali, pemantul dan jenama rekaan
  const kotak = new THREE.Group();
  const kuning = new THREE.MeshStandardMaterial({ color: "#e0a015", roughness: 0.62 });
  const badanKotak = new THREE.Mesh(new RoundedBoxGeometry(0.44, 0.42, 0.42, 5, 0.035), kuning);
  const tudung = new THREE.Mesh(
    new RoundedBoxGeometry(0.465, 0.075, 0.445, 4, 0.03),
    new THREE.MeshStandardMaterial({ color: "#232527", roughness: 0.7 }),
  );
  tudung.position.y = 0.21;
  const muka = kanvas(256, 256, (c) => {
    c.clearRect(0, 0, 256, 256);
    c.fillStyle = "#1d1f21";
    c.textAlign = "center";
    c.font = "italic 900 58px Verdana";
    c.fillText("KURIR", 128, 116);
    c.font = "700 24px Verdana";
    c.fillText("SAMPAI SELAMAT", 128, 154);
    c.fillStyle = "#e8ecef";
    c.fillRect(18, 196, 220, 16);
  });
  const mMuka = new THREE.MeshStandardMaterial({
    map: muka,
    transparent: true,
    roughness: 0.5,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  for (const [x, z, ry] of [
    [0, -0.212, Math.PI],
    [0.222, 0, Math.PI / 2],
    [-0.222, 0, -Math.PI / 2],
  ]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.36), mMuka);
    m.position.set(x, -0.01, z);
    m.rotation.y = ry;
    kotak.add(m);
  }
  kotak.add(badanKotak, tudung);
  kotak.position.set(0, 1.07, -0.75);
  kotak.traverse((o) => {
    if (o.isMesh) o.castShadow = o.receiveShadow = true;
  });
  mMuka.shadowSide = THREE.FrontSide;
  condong.add(kotak);
  const plat = new THREE.Mesh(
    new RoundedBoxGeometry(0.34, 0.02, 0.4, 2, 0.008),
    new THREE.MeshStandardMaterial({ color: "#1d1e20", metalness: 0.6, roughness: 0.5 }),
  );
  plat.position.set(0, 0.85, -0.74);
  condong.add(plat);

  // Lampu
  const kromLicin = new THREE.MeshStandardMaterial({ color: "#d9dbde", metalness: 1, roughness: 0.12 });
  const mangkuk = new THREE.Mesh(
    new THREE.SphereGeometry(0.108, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(-Math.PI / 2).scale(1, 1, 0.95),
    kromLicin,
  );
  const gelang = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.0095, 12, 44), kromLicin);
  const kanta = new THREE.Mesh(
    new THREE.SphereGeometry(0.21, 32, 10, 0, Math.PI * 2, 0, 0.5).rotateX(Math.PI / 2).translate(0, 0, -0.184),
    new THREE.MeshPhysicalMaterial({ color: "#c9d4d8", roughness: 0.08, metalness: 0.35, clearcoat: 1 }),
  );
  const depanLampu = new THREE.Group();
  depanLampu.add(mangkuk, gelang, kanta);
  depanLampu.position.set(0, 0.335, 0.6);
  depanLampu.scale.setScalar(1.09);
  for (const m of [mangkuk, gelang]) m.castShadow = true;
  balik.add(depanLampu);
  const lampu = new THREE.Mesh(
    new THREE.CircleGeometry(0.07, 28),
    new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffe3b0").multiplyScalar(2.6) }),
  );
  lampu.position.set(0, 0.335, 0.631);
  lampu.visible = false;
  balik.add(lampu);
  const brek = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.05), new THREE.MeshBasicMaterial({ color: "#ff2010" }));
  brek.position.set(0, 0.13, -0.876);
  brek.rotation.y = Math.PI;
  isi.add(brek);

  // Titik pegangan dan pijak untuk IK
  const titik = (induk, x, y, z) => {
    const o = new THREE.Object3D();
    o.position.set(x, y, z);
    induk.add(o);
    return o;
  };
  const pegang = { L: titik(balik, 0.4, 0.61, 0.215), R: titik(balik, -0.4, 0.61, 0.215) };
  const pijak = { L: titik(isi, 0.2, -0.29, -0.06), R: titik(isi, -0.2, -0.29, -0.06) };
  const tempat = titik(isi, 0, 0.325, -0.36);

  scene.add(akar);
  return {
    akar,
    condong,
    isi,
    pusing,
    roda,
    kotak,
    lampu,
    brek,
    pegang,
    pijak,
    tempat,
    jejariRoda: 0.31 * S,
    laju: 0,
    belok: 0,
    arah: 0,
    lean: 0,
  };
}

/** 1 semasa topi dipakai; muncung cap dimampatkan ke dalam topi. */
export const topiDipakai = { value: 0 };

/** Topi keledar separuh muka dengan visor. */
export function buatTopi() {
  const g = new THREE.Group();
  const cat = new THREE.MeshPhysicalMaterial({
    color: "#c98a10",
    roughness: 0.28,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    side: THREE.DoubleSide,
  });
  const hitam = new THREE.MeshStandardMaterial({ color: "#17181a", roughness: 0.6, side: THREE.DoubleSide });
  const kubah = new THREE.SphereGeometry(0.128, 40, 26, 0, Math.PI * 2, 0, 2.02);
  const p = kubah.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    // Buka bahagian muka dan panjangkan bahagian belakang
    const muka = Math.max(0, z / 0.128);
    p.setXYZ(i, x * 0.94, Math.max(y, -0.055 + muka * 0.085), z * 1.12);
  }
  kubah.computeVertexNormals();
  const topi = new THREE.Mesh(kubah, cat);
  const jalur = new THREE.Mesh(
    new THREE.TorusGeometry(0.13, 0.006, 8, 44).rotateX(Math.PI / 2).scale(0.94, 1, 1.12),
    hitam,
  );
  jalur.position.y = 0.031;
  const visor = new THREE.Mesh(
    new THREE.SphereGeometry(0.139, 30, 12, 0.3, Math.PI - 0.6, 1.33, 0.62).scale(0.96, 1, 1.14),
    new THREE.MeshPhysicalMaterial({
      color: "#26313a",
      transparent: true,
      opacity: 0.42,
      roughness: 0.05,
      side: THREE.DoubleSide,
    }),
  );
  visor.position.y = 0.012;
  g.add(topi, jalur, visor);
  for (const s of [-1, 1]) {
    const tali = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.12, 0.018), hitam);
    tali.position.set(s * 0.098, -0.09, 0.012);
    tali.rotation.z = s * -0.22;
    g.add(tali);
  }
  g.traverse((o) => {
    if (o.isMesh && o !== visor) o.castShadow = true;
  });
  return g;
}
