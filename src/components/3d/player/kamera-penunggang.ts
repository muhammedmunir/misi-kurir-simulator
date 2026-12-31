/** Pandangan mata penunggang (Pelan 017): kamera di hadapan muka kurier, bergerak bersama kenderaan. */
import { useGameStateStore } from "@/store/gamestate";
import { isCarLike, modelOf } from "@/vehicles/catalog";
import {
  type Bone,
  BufferGeometry,
  MathUtils,
  type Mesh,
  MeshBasicMaterial,
  type Object3D,
  type PerspectiveCamera,
  Quaternion,
  type SkinnedMesh,
  Vector3,
} from "three";
import { create } from "zustand";
import { cameraOrbit } from "../camera-orbit";
import { rideFit } from "../ride-fit";
import { playerMutable as s } from "./state";

const KUNCI = "mks.pandangan.v1";
/** Muka ke hadapan paksi leher, supaya topi keledar dan muka sentiasa di belakang kamera. */
const HADAPAN_MUKA = 0.17;
const PANDANG_MAKS = MathUtils.degToRad(100);
/** Pandangan rehat dalam kabin: jalan di tengah, papan pemuka dan stereng di bawah. */
const KABIN = { tunduk: MathUtils.degToRad(8), tundukMaks: MathUtils.degToRad(18), fov: 64, undur: 0.14 };
/** Pusat meter kabin duduk pada bahagian ini di bawah tengah skrin. */
const ARAS_METER = 0.74;
const FOV_HENDAL = 76;
/** Hendal duduk pada bahagian ini di bawah tengah skrin (1 = tepi bawah). */
const ARAS_HENDAL = 0.88;
const TUNDUK_MAKS = MathUtils.degToRad(26);
/** Penunggang tegak (basikal) memandang hampir tepat ke bawah pada hendal: mata diturunkan paling banyak sejauh ini. */
const TURUN_MAKS = 0.34;
/** Skrin telefon kurang menunduk, jadi mata turun lebih jauh supaya hendal basikal kekal dalam gambar. */
const TURUN_TELEFON = 0.18;
/** Mata di kedudukan sebenar penunggang, cukup jauh di belakang hendal untuk melihat meter dan kedua-dua cermin. */
const HENDAL = { jarak: 0.36, undur: 0.28, near: 0.2 };
const TURUN_MOTOR = 0.34;
/** Beza tunduk antara komputer 16:9 dengan telefon melintang. */
const TUNDUK_TELEFON = MathUtils.degToRad(11);
const NEAR = 0.06;
/**
 * Had tunduk mengikut bentuk skrin: skrin telefon yang rendah meletakkan ufuk di belakang papan arah jika
 * kamera menunduk sejauh pada komputer. Ufuk berada pada bahagian ini di atas tengah skrin (1 = tepi atas).
 */
export function tundukMaks(nisbah: number, fov: number): number {
  const ufuk = MathUtils.clamp(0.64 - (nisbah - 16 / 9) * 0.26, 0.46, 0.64);
  return Math.min(TUNDUK_MAKS, Math.atan(ufuk * Math.tan(MathUtils.degToRad(fov) / 2)));
}
/** Aras mata lebih tinggi daripada pangkal tengkorak. */
const NAIK_MATA = 0.09;

const baca = () => {
  try {
    return localStorage.getItem(KUNCI) === "penunggang";
  } catch {
    return false;
  }
};

export const usePandanganPenunggang = create<{ pilih: boolean }>(() => ({ pilih: baca() }));

export function tukarPandangan(): void {
  const pilih = !usePandanganPenunggang.getState().pilih;
  usePandanganPenunggang.setState({ pilih });
  try {
    localStorage.setItem(KUNCI, pilih ? "penunggang" : "susulan");
  } catch {
    // Storan disekat: pilihan kekal untuk sesi ini.
  }
}

export const bolehTukarPandangan = () => !s.onFoot && !s.transition;

/** Dibaca oleh meter kenderaan setiap bingkai. */
export const penunggang = { aktif: false };

const mata = new Vector3();
const arah = new Vector3();
const putar = new Quaternion();
const kepala = new Vector3();
/** Kedudukan kepala dalam ruang kenderaan, dilicinkan supaya kayuhan dan hentakan tidak menggegarkan kamera. */
const tempat = new Vector3();
let tulang: Object3D | null = null;
let motor: Object3D | null = null;
let kulit: SkinnedMesh[] = [];
let nearAsal = 0;
let tundukRehat = 0;
let turunRehat = 0;
let undurRehat = 0;

function cariTulang(adegan: Object3D): boolean {
  let akar = tulang;
  while (akar?.parent) akar = akar.parent;
  if (tulang && akar === adegan) return true;
  tulang = null;
  kulit = [];
  motor = adegan.getObjectByName("motor") ?? null;
  motor?.getObjectByName("rider")?.traverse((o) => {
    if (!tulang && /head$/i.test(o.name) && (o as { isBone?: boolean }).isBone) tulang = o;
    if ((o as SkinnedMesh).isSkinnedMesh) kulit.push(o as SkinnedMesh);
  });
  return !!tulang;
}

/** Tidak menulis warna atau kedalaman, tetapi masih menghasilkan bayang di jalan. */
const HALIMUNAN = new MeshBasicMaterial({ colorWrite: false, depthWrite: false });
type Asal = { bahan: Mesh["material"]; geometri: BufferGeometry; belah?: BufferGeometry };
const tersorok = new Map<Mesh, Asal>();
const terbelah = new WeakMap<BufferGeometry, BufferGeometry>();

/** Geometri watak yang sama, dengan segi tiga kepala dikumpulkan berasingan supaya boleh memakai bahan lain. */
export function belahKepala(m: SkinnedMesh, kepala: Object3D): BufferGeometry {
  const asal = m.geometry;
  const sudah = terbelah.get(asal);
  if (sudah) return sudah;
  const milik = new Set<number>();
  kepala.traverse((o) => milik.add(m.skeleton.bones.indexOf(o as Bone)));
  const { skinIndex, skinWeight, position } = asal.attributes;
  const diKepala = (i: number) => {
    let berat = 0;
    for (let k = 0; k < 4; k++) if (milik.has(skinIndex.getComponent(i, k))) berat += skinWeight.getComponent(i, k);
    return berat > 0.5;
  };
  const badan: number[] = [];
  const muka: number[] = [];
  const jumlah = asal.index?.count ?? position.count;
  const ke = (i: number) => asal.index?.getX(i) ?? i;
  for (let i = 0; i < jumlah; i += 3) {
    const tiga = [ke(i), ke(i + 1), ke(i + 2)];
    (tiga.some(diKepala) ? muka : badan).push(...tiga);
  }
  // Titik dikongsi dengan geometri asal, jadi hanya senarai segi tiga yang baharu dihantar ke kad grafik.
  const g = new BufferGeometry();
  g.attributes = asal.attributes;
  g.morphAttributes = asal.morphAttributes;
  g.morphTargetsRelative = asal.morphTargetsRelative;
  g.boundingBox = asal.boundingBox;
  g.boundingSphere = asal.boundingSphere;
  g.setIndex(badan.concat(muka));
  g.addGroup(0, badan.length, 0);
  g.addGroup(badan.length, muka.length, 1);
  terbelah.set(asal, g);
  return g;
}

/** Muka, rambut dan topi sendiri tidak dilukis dari mata penunggang; bulu mata dan visor boleh masuk ke dalam gambar. */
function sorokKepala(sorok: boolean) {
  if (!sorok) {
    for (const [m, asal] of tersorok) {
      m.material = asal.bahan;
      // Watak menukar geometrinya sendiri apabila topi berubah; hanya geometri belahan yang dipulangkan.
      if (m.geometry === asal.belah) m.geometry = asal.geometri;
    }
    tersorok.clear();
    return;
  }
  const kepala = tulang as Object3D;
  for (const m of kulit) {
    const kini = tersorok.get(m);
    if (kini && m.geometry === kini.belah) continue;
    const bahan = kini?.bahan ?? m.material;
    if (Array.isArray(bahan)) continue;
    const geometri = m.geometry;
    const belah = belahKepala(m, kepala);
    tersorok.set(m, { bahan, geometri, belah });
    m.geometry = belah;
    m.material = [bahan, HALIMUNAN];
  }
  kepala.getObjectByName("topi")?.traverse((o) => {
    const m = o as Mesh;
    if (!m.isMesh || m.material === HALIMUNAN) return;
    tersorok.set(m, { bahan: m.material, geometri: m.geometry });
    m.material = HALIMUNAN;
  });
}

function henti(kamera: PerspectiveCamera): false {
  if (penunggang.aktif) {
    sorokKepala(false);
    penunggang.aktif = false;
    kamera.near = nearAsal;
    kamera.updateProjectionMatrix();
  }
  return false;
}

/** Gerakan kepala: melihat ke dalam selekoh, terdorong ketika membrek, dan bergoyang mengikut jalan. */
const badan = { laju: 0, haluan: 0, pecut: 0, belok: 0, jarak: 0 };
const GOYANG: Partial<Record<string, number>> = { basikal: 0.0045, motor: 0.0032, lori: 0.004 };

function gerakBadan(baharu: boolean, laju: number, dt: number) {
  const h = MathUtils.clamp(dt, 1 / 240, 0.1);
  const beza = Math.atan2(Math.sin(s.motor.heading - badan.haluan), Math.cos(s.motor.heading - badan.haluan));
  // Kenderaan yang dialihkan ke tempat lain bukan selekoh atau brek.
  const lompat = baharu || Math.abs(beza) > 0.5 || Math.abs(laju - badan.laju) > 8;
  const pecut = lompat ? 0 : MathUtils.clamp((laju - badan.laju) / h, -8, 6);
  const belok = lompat ? 0 : MathUtils.clamp(beza / h, -1.4, 1.4);
  badan.pecut = baharu ? 0 : badan.pecut + (pecut - badan.pecut) * (1 - Math.exp(-5 * h));
  badan.belok = baharu ? 0 : badan.belok + (belok - badan.belok) * (1 - Math.exp(-4 * h));
  badan.laju = laju;
  badan.haluan = s.motor.heading;
  badan.jarak = (badan.jarak + Math.abs(laju) * h) % 6283;
}

/** Dipanggil oleh `CameraFollow`. `true` apabila kamera sudah ditulis. */
export function kameraPenunggang(kamera: PerspectiveCamera, adegan: Object3D, laju: number, dt: number): boolean {
  if (s.onFoot || s.transition || !usePandanganPenunggang.getState().pilih || !cariTulang(adegan)) return henti(kamera);
  const m = motor as Object3D;
  const baharu = !penunggang.aktif;
  // Tulang dan kenderaan dibaca bersama sebelum kenderaan bergerak, jadi bezanya tepat pada sebarang laju.
  m.worldToLocal((tulang as Object3D).getWorldPosition(kepala));
  if (baharu) {
    penunggang.aktif = true;
    nearAsal = kamera.near;
    tempat.copy(kepala);
  } else tempat.lerp(kepala, 1 - Math.exp(-5 * dt));

  const tenang = useGameStateStore.getState().settings.reducedMotion;
  gerakBadan(baharu, laju, dt);
  const hidup = tenang ? 0 : 1;
  cameraOrbit.yaw = MathUtils.clamp(cameraOrbit.yaw, -PANDANG_MAKS, PANDANG_MAKS);
  const jenis = modelOf(useGameStateStore.getState().activeVehicleId)?.kind;
  const kereta = isCarLike(jenis);
  // Mata mendahului kenderaan ke dalam selekoh, kecuali semasa mengundur atau apabila pemain sendiri menoleh.
  const selekoh = laju > 0.5 ? MathUtils.clamp(badan.belok * (kereta ? 0.2 : 0.12), -0.2, 0.2) * hidup : 0;
  const yaw = cameraOrbit.yaw + selekoh * (1 - MathUtils.smoothstep(Math.abs(cameraOrbit.yaw), 0.1, 0.5));
  sorokKepala(true);
  const genggam = rideFit.current?.grip;
  // Skrin lebar pada telefon: sudut mendatar dihadkan supaya tepi gambar tidak terherot.
  const tegak = MathUtils.radToDeg(2 * Math.atan(Math.tan(MathUtils.degToRad(54)) / kamera.aspect));
  const fovRehat = Math.min(kereta ? KABIN.fov : FOV_HENDAL, tegak);
  let rehat = KABIN.tunduk;
  const kabin = rideFit.current?.cabin;
  if (kabin) {
    // Tempat duduk van lebih tinggi daripada sterengnya, jadi kamera menunduk sehingga seluruh meter kelihatan.
    const bawah = tempat.y + NAIK_MATA - kabin.wheelY - 0.05;
    const jarak = kabin.wheelZ + 0.12 - tempat.z - HADAPAN_MUKA + KABIN.undur;
    const meter = Math.atan(ARAS_METER * Math.tan(MathUtils.degToRad(fovRehat) / 2));
    rehat = MathUtils.clamp(Math.atan2(bawah, jarak) - meter, KABIN.tunduk, KABIN.tundukMaks);
  }
  // Dari kedudukan itu dagu dan bahu sendiri berada di hadapan mata, lebih dekat daripada hendal, jadi ia dipotong.
  const near = kereta ? NEAR : genggam && jenis === "basikal" ? 0.25 : HENDAL.near;
  let turun = 0;
  // Kabin model lebih sempit daripada kereta sebenar: dari muka kurier, stereng hanya sejengkal dari mata.
  let undur = kabin ? KABIN.undur : 0;
  if (!kereta) {
    // Setiap motor mempunyai hendal dan badan penunggang yang berbeza, jadi sudutnya dikira daripada kedudukan sebenar.
    const [y, z] = genggam ? [genggam.y, genggam.z] : jenis === "basikal" ? [1.02, 0.36] : [1.04, 0.26];
    const bawah = tempat.y + NAIK_MATA - y;
    const jarak = z - tempat.z - HADAPAN_MUKA;
    undur = MathUtils.clamp(HENDAL.jarak - jarak, 0, HENDAL.undur);
    const depan = Math.max(0.15, jarak + undur);
    const had = tundukMaks(kamera.aspect, fovRehat);
    const tepi = Math.atan(ARAS_HENDAL * Math.tan(MathUtils.degToRad(fovRehat) / 2));
    // Hanya basikal: cermin angin dan kepala skuter menutup jalan jika mata turun serendah itu.
    const lebih = jenis === "basikal" ? (TURUN_TELEFON * (TUNDUK_MAKS - had)) / TUNDUK_TELEFON : 0;
    turun = MathUtils.clamp(
      bawah - depan * Math.tan(had + tepi),
      0,
      jenis === "basikal" ? TURUN_MAKS + lebih : TURUN_MOTOR,
    );
    rehat = MathUtils.clamp(Math.atan2(bawah - turun, depan) - tepi, MathUtils.degToRad(10), had);
  }
  const lembut = baharu ? 1 : 1 - Math.exp(-3 * dt);
  tundukRehat += (rehat - tundukRehat) * lembut;
  turunRehat += (turun - turunRehat) * lembut;
  undurRehat += (undur - undurRehat) * lembut;
  const tunduk = MathUtils.clamp(tundukRehat + cameraOrbit.pitch - badan.pecut * 0.006 * hidup, -0.45, 1);
  arah.set(Math.sin(yaw) * Math.cos(tunduk), -Math.sin(tunduk), Math.cos(yaw) * Math.cos(tunduk));

  m.updateWorldMatrix(true, false);
  mata.copy(tempat);
  // Mata diturunkan untuk melihat hendal sahaja. Semasa menoleh ia kembali ke aras kepala, jauh daripada bahu.
  const hadapan = 1 - MathUtils.smoothstep(Math.abs(yaw), 0.3, 0.95);
  mata.x += Math.sin(yaw) * HADAPAN_MUKA;
  mata.z += Math.cos(yaw) * HADAPAN_MUKA - undurRehat * hadapan;
  mata.y += NAIK_MATA - turunRehat * hadapan;
  const sisi = badan.belok * laju;
  if (!tenang) {
    const j = badan.jarak;
    const goyang = (GOYANG[jenis ?? ""] ?? 0.0022) * MathUtils.smoothstep(Math.abs(laju), 0.5, 10);
    mata.y += goyang * (Math.sin(j * 1.9) + 0.6 * Math.sin(j * 4.7 + 1.3) * Math.sin(j * 0.31));
    mata.x += goyang * 0.7 * Math.sin(j * 0.83);
    mata.z -= badan.pecut * 0.004;
    // Penunggang merebahkan badan ke dalam selekoh; penumpang kereta pula terdorong ke luar.
    mata.x += MathUtils.clamp(sisi * (kereta ? -0.0025 : 0.0015), -0.03, 0.03);
    if (jenis === "basikal") {
      mata.x += Math.sin(s.bicycleCrank) * 0.007 * Math.min(1, Math.abs(s.lastThrottle));
      mata.y += Math.sin(s.bicycleCrank * 2) * 0.004 * Math.min(1, Math.abs(s.lastThrottle));
    }
  }
  m.localToWorld(mata);
  if (!tenang) mata.y += Math.min(0.006, Math.max(0, laju - 6) * 0.0006) * Math.sin(performance.now() * 0.023);
  // Ufuk hampir rata: hanya haluan kenderaan diikut, dengan sedikit condong supaya selekoh terasa.
  arah.applyQuaternion(putar.setFromAxisAngle(kamera.up, s.motor.heading));
  kamera.position.copy(mata);
  kamera.lookAt(mata.add(arah));
  kamera.rotateZ(MathUtils.clamp(sisi * (kereta ? -0.003 : 0.024), -0.17, 0.17) * hidup);

  const fov = fovRehat + (tenang ? 0 : Math.min(5, laju * 0.2));
  if (baharu || Math.abs(kamera.fov - fov) > 0.01 || kamera.near !== near) {
    kamera.fov = baharu ? fov : kamera.fov + (fov - kamera.fov) * (1 - Math.exp(-4 * dt));
    kamera.near = near;
    kamera.updateProjectionMatrix();
  }
  return true;
}
