import { useMuat } from "@/store/muat";
import { SUDUT_FOTO } from "@/world/sudut-foto";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { sunlightView } from "../Atmosphere";
import { onCameraOcclusion } from "../camera-occlusion";
import { kotakDalamCermin } from "../pandangan-belakang";
import { tambahPelanggar } from "../player/colliders";
import { playerState } from "../player/world-state";
import { TELEFON } from "../rupa";
import { segmentIntersectsBox } from "../station-geometry";
import { STRUKTUR } from "../sudut-foto";
import { susunShader } from "../susun-shader";
import { type Tahap, bahanBangunan, meshBangunan } from "./bangunan/bahan-bangunan";
import { type Papan, binaBangunan } from "./bangunan/jenis";
import { binaLapangan, perabotLapangan } from "./bangunan/lapangan";
import { buatPapanNama } from "./bangunan/papan-nama";
import { Pembina } from "./bangunan/pembina";
import { type Bangunan, susunBangunan } from "./bangunan/susun-bangunan";
import { perabotIndustri, susunIndustri } from "./bangunan/susun-industri";
import type { Lapangan } from "./lapangan";
import { lapangan } from "./peta-tanah";
import { ringkas } from "./ringkas";
import { sasaranLukis, useSediaShader } from "./sedia-shader";
import { letakTempat, tempatOrang } from "./tempat-orang";

/** Barang kecil di anjung dan kaki lima dilukis dalam jarak ini sahaja. */
const DEKAT = TELEFON ? 28 : 46;
/** Geometri dekat dibina lebih awal supaya ia siap sebelum diperlukan. */
const SEDIA = TELEFON ? 56 : 80;
const JAUH = 420;
/** Petak cantuman (m) bagi bentuk yang hanya membuang bayang. */
const SEL_BAYANG = 0.3;
/** Pada telefon, bangunan yang lebih jauh daripada ini memakai bentuk yang dicantum. */
const SAYUP = 62;
const SEL_SAYUP = 0.3;

/** Sekali sahaja: perabot baharu yang pejal, supaya kurir tidak menembusi gol, batas dan kontena. */
const PERABOT = [...perabotIndustri(), ...lapangan().flatMap(perabotLapangan)];

type Isi = { b: Bangunan; matriks: THREE.Matrix4; kotak: THREE.Box3; dinding: THREE.Color; aksen: THREE.Color };
type Kelompok = { isi: Isi[]; bayang: THREE.InstancedMesh; tahap: [Tahap, Tahap | null, Tahap | null] };

/**
 * Pemilihan bagi skrin dibuat bagi setiap bangunan dalam useFrame. Sempadan ini pula membolehkan peta bayang dekat
 * dan pantulan melangkau bangunan yang jauh daripada kawasannya.
 */
function sempadan(mesh: THREE.InstancedMesh) {
  mesh.boundingSphere = new THREE.Sphere();
}
const bola = new THREE.Sphere();
function luaskan(mesh: THREE.InstancedMesh, kotak: THREE.Box3) {
  kotak.getBoundingSphere(bola);
  if (mesh.count === 1) mesh.boundingSphere?.copy(bola);
  else mesh.boundingSphere?.union(bola);
}

function tahap(geometri: THREE.BufferGeometry, bahan: THREE.Material, n: number): Tahap {
  const t = meshBangunan(geometri, bahan, n);
  t.mesh.count = 0;
  t.mesh.visible = false;
  sempadan(t.mesh);
  return t;
}

function bina() {
  const { bahan, pudar: bahanPudar, sedia, buang } = bahanBangunan();
  const akar = new THREE.Group();
  akar.name = "bangunan";
  const kumpulan = new Map<string, Bangunan[]>();
  for (const b of [...susunBangunan(), ...susunIndustri()])
    kumpulan.set(b.kunci, [...(kumpulan.get(b.kunci) ?? []), b]);
  const papan: { bangunan: Bangunan; papan: readonly Papan[] }[] = [];
  tempatOrang.length = 0;
  const kelompok = [...kumpulan.values()].map((senarai): Kelompok => {
    const [{ resipi, saiz, benih }] = senarai;
    const jauh = binaBangunan(resipi, saiz, benih, false);
    const had = jauh.geometri.boundingBox ?? new THREE.Box3();
    const isi = senarai.map((b) => {
      const matriks = new THREE.Matrix4().makeRotationY(b.rotY).setPosition(b.x, 0, b.z);
      papan.push({ bangunan: b, papan: jauh.papan });
      for (const t of jauh.tempat) tempatOrang.push(letakTempat(t, matriks));
      return {
        b,
        matriks,
        kotak: had.clone().applyMatrix4(matriks),
        dinding: new THREE.Color(b.dinding),
        aksen: new THREE.Color(b.aksen),
      };
    });
    // Sebelum `tahap`: atribut warna setiap salinan tidak boleh dikongsi antara dua mesh.
    const bayang = meshBayang(ringkas(jauh.geometri, SEL_BAYANG), isi.length);
    const sayup = TELEFON ? tahap(ringkas(jauh.geometri, SEL_SAYUP), bahan, isi.length) : null;
    const t = tahap(jauh.geometri, bahan, isi.length);
    akar.add(t.mesh, bayang);
    if (sayup) akar.add(sayup.mesh);
    return { isi, tahap: [t, null, sayup], bayang };
  });
  const padang: (Padang | null)[] = lapangan().map(() => null);
  const mercu = SUDUT_FOTO.map(({ id, x, z }) => {
    const b = new Pembina(true);
    STRUKTUR[id](b);
    const { mesh } = meshBangunan(b.siap(), bahan, 1);
    mesh.name = `mercu-${id}`;
    mesh.setMatrixAt(0, new THREE.Matrix4().setPosition(x, 0, z));
    akar.add(mesh);
    return mesh;
  });
  const nama = buatPapanNama(papan);
  akar.add(nama.mesh);
  return {
    akar,
    kelompok,
    nama,
    padang,
    mercu,
    bahan,
    bahanPudar,
    sedia,
    pudar: new Set<number>() as ReadonlySet<number>,
    /** Kedai dan kanopi stesen yang menghalang pandangan; dikira di sini kerana ia tiada kotak kamera. */
    pudarSendiri: new Set<number>(),
    berlegap: kelompok.flatMap((k) => k.isi.filter((i) => i.b.legap)),
    sorok: new Set<number>() as ReadonlySet<number>,
    tanda: "",
    buang() {
      nama.buang();
      buang();
      for (const m of mercu) m.geometry.dispose();
      for (const p of padang) for (const m of p ? [p.jauh, p.dekat] : []) m?.geometry.dispose();
      for (const k of kelompok) {
        k.bayang.geometry.dispose();
        for (const s of k.tahap) s?.mesh.geometry.dispose();
      }
    },
  };
}
const bahanBayang = new THREE.MeshBasicMaterial();
/** Bayang bangunan dekat daripada geometri ringan. Dilukis dalam peta bayang sahaja, bukan pada skrin. */
function meshBayang(geometri: THREE.BufferGeometry, n: number) {
  const mesh = new THREE.InstancedMesh(geometri, bahanBayang, n);
  mesh.name = "bayang-bangunan";
  mesh.count = 0;
  mesh.visible = false;
  mesh.castShadow = true;
  sempadan(mesh);
  let simpan = 0;
  mesh.onBeforeRender = () => {
    simpan = mesh.count;
    mesh.count = 0;
  };
  mesh.onAfterRender = () => {
    mesh.count = simpan;
  };
  return mesh;
}

/** Tidak pernah dilukis; hanya untuk menyusun shader pudar selepas tirai dibuka. */
function contohPudar(bahan: THREE.Material) {
  const { mesh } = meshBangunan(new THREE.BoxGeometry(), bahan, 1);
  mesh.count = 0;
  mesh.frustumCulled = false;
  return mesh;
}
type Set3D = ReturnType<typeof bina>;

const jarak = (k: Isi, p: { x: number; z: number }) => Math.hypot(k.b.x - p.x, k.b.z - p.z);

/** Bina satu geometri dekat bagi kelompok yang paling hampir; pulangkan false apabila tiada lagi yang perlu. */
function sediaDekat(a: Set3D, p: { x: number; z: number }, had: number) {
  let pilihan: Kelompok | undefined;
  let terdekat = had;
  for (const k of a.kelompok) {
    if (k.tahap[1]) continue;
    for (const i of k.isi) {
      const d = jarak(i, p);
      if (d < terdekat) {
        terdekat = d;
        pilihan = k;
      }
    }
  }
  if (!pilihan) return false;
  const { resipi, saiz, benih } = pilihan.isi[0].b;
  const t = tahap(binaBangunan(resipi, saiz, benih, true).geometri, a.bahan, pilihan.isi.length);
  t.mesh.castShadow = false;
  pilihan.tahap[1] = t;
  a.akar.add(t.mesh);
  return true;
}

/** Sebuah lapangan; daun dan kelopak penuh hanya bagi kebun dan taman yang hampir. */
type Padang = { jauh: THREE.InstancedMesh; dekat?: THREE.InstancedMesh };
const PADANG_DEKAT = TELEFON ? 13 : 24;
const bertanam = (l: Lapangan) => l.jenis === "kebun" || l.jenis === "taman";
/** Dari tepi petak, bukan dari tengahnya. */
const jarakPadang = (l: Lapangan, p: { x: number; z: number }) => {
  const [w, d] = l.putar ? [l.d, l.w] : [l.w, l.d];
  return Math.hypot(Math.max(0, Math.abs(l.x - p.x) - w / 2), Math.max(0, Math.abs(l.z - p.z) - d / 2));
};

/** Gelanggang, kebun dan taman: bina satu yang sudah dekat; pulangkan false apabila tiada lagi. */
function sediaPadang(a: Set3D, p: { x: number; z: number }) {
  for (const [i, l] of lapangan().entries()) {
    const ada = a.padang[i];
    const jauh = jarakPadang(l, p);
    if (ada ? ada.dekat || !bertanam(l) || jauh > PADANG_DEKAT + 12 : jauh > SEDIA) continue;
    const { mesh } = meshBangunan(binaLapangan(l, i * 71 + 9, !!ada), a.bahan, 1);
    mesh.name = "lapangan";
    mesh.setMatrixAt(0, new THREE.Matrix4().makeRotationY(l.putar ? Math.PI / 2 : 0).setPosition(l.x, 0, l.z));
    if (ada) ada.dekat = mesh;
    else a.padang[i] = { jauh: mesh };
    a.akar.add(mesh);
    return true;
  }
  return false;
}

const mata = { x: 0, y: 0, z: 0 };
const kepala = { x: 0, y: 0, z: 0 };
function pudarkanSendiri(a: Set3D, kamera: THREE.Vector3) {
  const p = playerState.getCameraPosition();
  let berubah = false;
  for (const { b } of a.berlegap) {
    let kena = false;
    if (b.legap && Math.hypot(b.x - kamera.x, b.z - kamera.z) < 40) {
      const [c, s] = [Math.cos(b.rotY), Math.sin(b.rotY)];
      for (const [t, q, naik] of [
        [mata, kamera, 0],
        [kepala, p, 1],
      ] as const) {
        const [x, z] = [q.x - b.x, q.z - b.z];
        t.x = x * c - z * s;
        t.y = q.y + naik;
        t.z = x * s + z * c;
      }
      kena = segmentIntersectsBox(mata, kepala, b.legap);
    }
    if (kena === a.pudarSendiri.has(b.halangan)) continue;
    berubah = true;
    if (kena) a.pudarSendiri.add(b.halangan);
    else a.pudarSendiri.delete(b.halangan);
  }
  if (berubah) a.nama.pudarkan(new Set([...a.pudar, ...a.sorok, ...a.pudarSendiri]));
}

/** Bangunan rupa baharu: tapak dan ketinggian sama dengan kotak pelanggaran, lukisan daripada kit kod. */
export default function BangunanBaharu() {
  const a = useMemo(() => {
    const s = bina();
    tambahPelanggar(PERABOT);
    const p = playerState.getPosition();
    while (sediaDekat(s, p, DEKAT));
    return s;
  }, []);
  useEffect(() => {
    const lepas = onCameraOcclusion((kena, sorok) => {
      a.pudar = kena;
      a.sorok = sorok;
      a.nama.pudarkan(new Set([...kena, ...sorok, ...a.pudarSendiri]));
    });
    return () => {
      lepas();
      a.buang();
    };
  }, [a]);
  const contoh = useMemo(() => contohPudar(a.bahanPudar), [a]);
  useEffect(() => () => void contoh.geometry.dispose(), [contoh]);
  useSediaShader(a.akar);
  const alat = useMemo(() => ({ pandang: new THREE.Frustum(), m: new THREE.Matrix4(), bingkai: 0, susun: false }), []);
  useFrame(({ camera, gl, scene }) => {
    if (!alat.susun && sasaranLukis.current) {
      alat.susun = true;
      susunShader(gl, contoh, camera, scene as THREE.Scene, sasaranLukis.current).then(() => {
        a.sedia.pudar = true;
      });
    }
    // Bingkai jarang semasa memuat, jadi setiap satu menyediakan bangunan yang akan didekati.
    if (++alat.bingkai % 12 === 0 || !useMuat.getState().siap) {
      const p = playerState.getPosition();
      if (!sediaDekat(a, p, SEDIA)) sediaPadang(a, p);
      a.padang.forEach((m, i) => {
        if (!m) return;
        const jauh = jarakPadang(lapangan()[i], camera.position);
        const rapat = !!m.dekat && jauh < PADANG_DEKAT;
        if (m.dekat) m.dekat.visible = rapat;
        m.jauh.visible = !rapat && jauh < SEDIA + 20;
      });
    }
    SUDUT_FOTO.forEach((s, i) => {
      a.mercu[i].visible = Math.hypot(s.x - camera.position.x, s.z - camera.position.z) < s.nampak;
    });
    camera.updateMatrixWorld();
    alat.pandang.setFromProjectionMatrix(alat.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    pudarkanSendiri(a, camera.position);
    let tanda = "";
    for (const k of a.kelompok)
      for (const i of k.isi) {
        const d = jarak(i, camera.position);
        const nampak =
          !a.sorok.has(i.b.halangan) &&
          d < JAUH &&
          (alat.pandang.intersectsBox(i.kotak) ||
            kotakDalamCermin(i.kotak) ||
            (d < 120 && sunlightView.intersectsBox(i.kotak)));
        tanda += !nampak
          ? "0"
          : (d < DEKAT && k.tahap[1] ? 2 : d > SAYUP && k.tahap[2] ? 3 : 1) +
            (a.sedia.pudar && (a.pudar.has(i.b.halangan) || a.pudarSendiri.has(i.b.halangan)) ? 3 : 0);
      }
    if (tanda === a.tanda) return;
    a.tanda = tanda;
    let n = 0;
    for (const { isi, tahap: t, bayang } of a.kelompok) {
      bayang.count = 0;
      for (const s of t) {
        if (!s) continue;
        s.mesh.count = 0;
        s.mesh.renderOrder = 0;
        s.mesh.material = a.bahan;
      }
      for (const i of isi) {
        const kod = Number(tanda[n++]);
        if (!kod) continue;
        const s = t[(kod - 1) % 3];
        if (!s) continue;
        const { mesh, keadaan } = s;
        const j = mesh.count++;
        // Yang paling dekat dilukis dahulu, sebelum tanah dan rumput, supaya piksel di belakangnya dilangkau.
        mesh.renderOrder = Math.min(mesh.renderOrder, Math.round(jarak(i, camera.position)) - JAUH);
        if (kod > 3) mesh.material = a.bahanPudar;
        mesh.setMatrixAt(j, i.matriks);
        luaskan(mesh, i.kotak);
        if (s === t[1]) {
          bayang.setMatrixAt(bayang.count++, i.matriks);
          luaskan(bayang, i.kotak);
        }
        mesh.geometry.attributes.catDinding.setXYZ(j, i.dinding.r, i.dinding.g, i.dinding.b);
        mesh.geometry.attributes.catAksen.setXYZ(j, i.aksen.r, i.aksen.g, i.aksen.b);
        keadaan.setXY(j, kod > 3 ? 1 : 0, (Math.abs(i.b.halangan) % 53) / 53);
      }
      bayang.visible = bayang.count > 0;
      if (bayang.visible) bayang.instanceMatrix.needsUpdate = true;
      for (const s of t) {
        if (!s) continue;
        s.mesh.visible = s.mesh.count > 0;
        if (!s.mesh.visible) continue;
        s.mesh.instanceMatrix.needsUpdate = s.keadaan.needsUpdate = true;
        s.mesh.geometry.attributes.catDinding.needsUpdate = true;
        s.mesh.geometry.attributes.catAksen.needsUpdate = true;
      }
    }
  });
  return <primitive object={a.akar} />;
}
