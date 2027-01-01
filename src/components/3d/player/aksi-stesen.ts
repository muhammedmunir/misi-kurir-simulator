/**
 * Mengisi minyak, mengecas dan menukar bateri dengan tangan.
 *
 * Transaksi selesai sebaik butang panel ditekan; modul ini hanya menggerakkan badan. Kurier membayar di pam, membuka
 * pelana atau penutup tangki, mengisi, menutupnya semula dan memulangkan muncung. `playerMutable.pos` tidak berubah
 * semasa aksi.
 */
import { SELA_ALIR, bipPengimbas, bunyiAlir, bunyiKlik } from "@/audio/sound";
import { useGameStateStore } from "@/store/gamestate";
import { modelOf } from "@/vehicles/catalog";
import { stopCharging, useCharging } from "@/vehicles/charge-session";
import { CHARGE_STATIONS, facingRotation } from "@/vehicles/charge-stations";
import { FUEL_STATIONS, useFuelStation } from "@/vehicles/fuel-stations";
import { activeVehicleOf } from "@/vehicles/garage";
import { useIsian } from "@/vehicles/isian";
import { type Badan, TERIMA, bolehTerima, pekerjaBaharu } from "@/vehicles/pekerja-stesen";
import { Euler, MathUtils, Matrix4, type Object3D, Quaternion, Vector3 } from "three";
import { rideFit } from "../ride-fit";
import { solveTwoBoneIK } from "../rider-ik";
import { RUPA_BAHARU } from "../rupa";
import { PLAYER_RADIUS, resolveCircle } from "../world-collision";
import { COLLIDERS } from "./colliders";
import { type Titik, elakKenderaan } from "./elak-kenderaan";
import { playerMutable as s } from "./state";

export type JenisAlat = "muncung" | "palam" | "bateri" | "telefon" | "wang";
interface Letak {
  pos: Vector3;
  putar: Quaternion;
}
export interface Punca extends Letak {
  jenis: JenisAlat;
  /** Tempat hos keluar dari pam. */
  saluran: Vector3;
  /** Arah mendatar dari pam ke pemain. */
  luar: Vector3;
}

const ATAS = new Vector3(0, 1, 0);
const matriks = new Matrix4();
/** Alat menghala sepanjang +z setempat. */
function halakan(arah: Vector3, out = new Quaternion()) {
  return out.setFromRotationMatrix(matriks.lookAt(arah, new Vector3(), ATAS));
}

function punca(
  jenis: JenisAlat,
  asas: { x: number; z: number },
  putarY: number,
  [x, y, z]: readonly [number, number, number],
  arah: readonly [number, number, number],
  saluran: readonly [number, number, number],
): Punca {
  const dunia = (v: readonly [number, number, number]) =>
    new Vector3(...v).applyAxisAngle(ATAS, putarY).add({ x: asas.x, y: 0, z: asas.z });
  const hala = new Vector3(...arah).applyAxisAngle(ATAS, putarY).normalize();
  return {
    jenis,
    pos: dunia([x, y, z]),
    putar: halakan(hala),
    saluran: dunia(saluran),
    luar: new Vector3(-hala.x, 0, -hala.z).normalize(),
  };
}

/** Muncung, palam dan slot bateri di sisi pemain bagi setiap stesen. */
export const PUNCA: readonly { x: number; z: number; punca: readonly Punca[] }[] = [
  ...FUEL_STATIONS.map(({ position }) => ({
    ...position,
    punca: [-2.05, 2.05].map((x) => {
      const d = -Math.sign(x);
      return punca("muncung", position, 0, [x + d * 0.43, 1.2, 0], [-d, -0.75, 0], [x + d * 0.29, 1.5, 0.08]);
    }),
  })),
  ...CHARGE_STATIONS.map((st) => ({
    ...st.position,
    punca:
      st.kind === "cas"
        ? [-1.75, 1.75].map((x) => {
            const d = -Math.sign(x);
            return punca(
              "palam",
              st.position,
              facingRotation(st),
              [x + d * 0.43, 1.16, -3.52],
              [-d, -0.6, 0],
              [x + d * 0.27, 0.62, -3.5],
            );
          })
        : [-0.75, 0.75].map((x) =>
            punca("bateri", st.position, facingRotation(st), [x, 0.86, -2.42], [0, 0, -1], [x, 0.86, -2.42]),
          ),
  })),
];

/** Separuh lebar dan panjang badan, dan lubang tangki pada sisi kiri (+x). */
const BADAN = {
  basikal: { w: 0.28, l: 0.9 },
  motor: { w: 0.28, l: 0.9 },
  // Permukaan sisi diukur pada model setiap rupa; kotak tangki lori berada di bawah lantai muatan.
  kereta: { w: 0.9, l: 2.2, tangki: [RUPA_BAHARU ? 0.842 : 0.797, 0.84, -1.26] },
  van: { w: 0.95, l: 2.4, tangki: [RUPA_BAHARU ? 0.926 : 0.9, 1.02, -1.42] },
  lori: { w: 1.13, l: 3.3, tangki: [RUPA_BAHARU ? 0.866 : 0.72, 0.72, 0.65] },
} as const;
/** Pegangan ke hujung muncung, hujung palam dan muka bateri. */
const HULU: Record<JenisAlat, number> = { muncung: 0.25, palam: 0.13, bateri: 0.08, telefon: 0.05, wang: 0.07 };

/** Bahagian yang dibuka semasa aksi, 0 (tutup) hingga 1. Modul lukisan membacanya; tiada yang menunggu lukisan. */
export const bukaan = {
  pelana: 0,
  /** Penutup tangki, pintu kecil tangki kereta atau penutup port cas. */
  penutup: 0,
  /** Pintu kabinet bateri, tersusun seperti `Punca` stesen itu. */
  kabinet: [0, 0],
  /** Sisi kenderaan tempat penutup dibuka: 1 kiri, −1 kanan. */
  sisi: 1,
  jenis: null as JenisAlat | null,
  /** Arahan pada skrin kabinet bateri. */
  arahan: "sedia" as "sedia" | "letak" | "ambil" | "siap",
};
const tuju = { pelana: 0, penutup: 0, kabinet: [0, 0] };
/** Masa (s) setiap bahagian dibuka atau ditutup. */
export const MASA_BUKA = 0.45;

function kemasBukaan(dt: number) {
  const gerak = (kini: number, ke: number) => kini + MathUtils.clamp(ke - kini, -dt / MASA_BUKA, dt / MASA_BUKA);
  bukaan.pelana = gerak(bukaan.pelana, tuju.pelana);
  bukaan.penutup = gerak(bukaan.penutup, tuju.penutup);
  for (const i of [0, 1]) bukaan.kabinet[i] = gerak(bukaan.kabinet[i], tuju.kabinet[i]);
}
function tutupSemua() {
  bukaan.arahan = "sedia";
  tuju.pelana = tuju.penutup = 0;
  tuju.kabinet.fill(0);
}

/** Apa yang ditunjukkan oleh skrin pam: liter dalam isian ini, dan sama ada bayaran sudah diterima. */
export const skrinPam = { punca: null as Punca | null, liter: 0, diterima: false };

/** Pekerja stesen minyak: `langkahPekerja` dipanggil oleh lukisannya, dan `panggil` ditulis di sini. */
export const pekerja = {
  orang: pekerjaBaharu(),
  /** Sisi pulau tempat kurier menunggu untuk membayar tunai, atau 0. */
  panggil: 0,
  /** Wang berada di tangan pekerja. */
  wang: false,
};
const [STESEN_MINYAK] = FUEL_STATIONS;

/** Kotak kenderaan aktif, setempat kepada stesen minyak; null jika ia jauh. */
export function kenderaanDiPam(): Badan | null {
  const { badan, x, z, heading } = kenderaan();
  const setempat = { x: x - STESEN_MINYAK.position.x, z: z - STESEN_MINYAK.position.z };
  return Math.hypot(setempat.x, setempat.z) < 14 ? { ...setempat, heading, w: badan.w, l: badan.l } : null;
}

export const aksi = {
  hidup: false,
  pos: new Vector3(),
  arah: 0,
  laju: 0,
  tunduk: 0,
  /** Tangan kanan pada alat; bateri dipegang dengan kedua-dua tangan. */
  pegang: false,
  punca: null as Punca | null,
  /** Alat yang sudah meninggalkan tempatnya. */
  alat: null as (Letak & { jenis: JenisAlat }) | null,
};

const hadapan = (arah: number, out = new Vector3()) => out.set(Math.sin(arah), 0, Math.cos(arah));
/** Kurier berdiri di belakang pegangan, dengan alat sedikit ke kanan badan. */
function berdiri(p: Letak, hala: Vector3, kanan: number): Titik {
  return { x: p.pos.x - hala.x * 0.44 + hala.z * kanan, z: p.pos.z - hala.z * 0.44 - hala.x * kanan };
}

/** Kotak badan kenderaan aktif, untuk orang yang berjalan mengelilinginya. */
export const badanAktif = () => {
  const { model, badan, x, z, heading } = kenderaan();
  return { x, z, heading, w: badan.w, l: badan.l, rodaDua: !("tangki" in badan), kind: model?.kind ?? "motor" };
};
function kenderaan() {
  const id = useGameStateStore.getState().activeVehicleId;
  const model = modelOf(id);
  return { model, badan: BADAN[model?.kind ?? "motor"], ...s.motor };
}

/** Ruang di bawah pelana, dari titik duduk ke belakang (m). */
export const MULUT_TANGKI = -0.06;
/** Pelana model ini tidak berengsel; baterinya di bawah lantai kaki. */
const BATERI_LANTAI = "e-moto-pantas";
/** Tangki atau bateri berada di bawah pelana yang perlu diangkat. */
const bawahPelana = (jenis: JenisAlat) => {
  const { model, badan } = kenderaan();
  return (
    !("tangki" in badan) &&
    ((jenis === "bateri" && model?.id !== BATERI_LANTAI) || (jenis === "muncung" && model?.id !== "sport-250"))
  );
};

/** Letak alat apabila sudah masuk ke dalam lubang tangki, port cas atau ruang bateri. */
function lubang(jenis: JenisAlat, dari: Titik): Letak & { hala: Vector3 } {
  const k = kenderaan();
  const kiri = new Vector3(Math.cos(k.heading), 0, -Math.sin(k.heading));
  const sisi = (dari.x - k.x) * kiri.x + (dari.z - k.z) * kiri.z < 0 ? -1 : 1;
  const hala = kiri.clone().multiplyScalar(-sisi);
  const setempat = new Vector3();
  const arah = hala.clone();
  if ("tangki" in k.badan) {
    const [x, y, z] = k.badan.tangki;
    setempat.set(sisi * x, y, z);
    arah.y = jenis === "muncung" ? -0.42 : -0.1;
  } else {
    const { y, z } = rideFit.current?.seat ?? { y: 0.78, z: -0.12 };
    // Motor sport mempunyai tangki di hadapan pelana; kapcai mengisi di bawah pelana.
    const tangki = k.model?.id === "sport-250";
    if (jenis === "muncung") {
      setempat.set(0, tangki ? y + 0.13 : y - 0.05, z + (tangki ? 0.38 : MULUT_TANGKI));
      arah.y = -1.9;
    } else if (jenis === "bateri" && k.model?.id === BATERI_LANTAI) setempat.set(sisi * 0.04, 0.5, z + 0.5);
    else if (jenis === "bateri") setempat.set(sisi * 0.02, y + 0.14, z + MULUT_TANGKI);
    else {
      setempat.set(sisi * 0.17, y - 0.2, z + 0.1);
      arah.y = -0.1;
    }
  }
  arah.normalize();
  const pos = setempat.applyAxisAngle(ATAS, k.heading).add({ x: k.x, y: 0, z: k.z });
  pos.addScaledVector(arah, -HULU[jenis]);
  return { pos, putar: halakan(arah), hala };
}

const paksiX = new Vector3();
/** Mulut tangki atau port cas pada badan kenderaan: +x keluar, +z ke hadapan atau ke sisi kenderaan. */
export function letakTangki(jenis: JenisAlat, sisi: number): Letak {
  const { x, z, heading, badan } = kenderaan();
  const l = lubang(jenis, {
    x: x + Math.cos(heading) * sisi,
    z: z - Math.sin(heading) * sisi,
  });
  const keluar = new Vector3(0, 0, -1).applyQuaternion(l.putar);
  const pos = l.pos.clone().addScaledVector(keluar, -HULU[jenis]);
  if ("tangki" in badan) keluar.setY(0).normalize();
  else if (jenis === "muncung") keluar.set(0, 1, 0);
  const depan = hadapan(heading);
  paksiX.copy(keluar);
  const atas = new Vector3().crossVectors(depan, paksiX).normalize();
  depan.crossVectors(paksiX, atas).normalize();
  return { pos, putar: new Quaternion().setFromRotationMatrix(matriks.makeBasis(paksiX, atas, depan)) };
}

/** Alat di sisi badan semasa berjalan. */
function dibawa(out: Letak, jenis: JenisAlat) {
  const f = hadapan(aksi.arah);
  const dua = jenis === "bateri";
  out.pos
    .copy(aksi.pos)
    .addScaledVector(f, dua ? 0.36 : 0.3)
    .add({ x: -f.z * (dua ? 0 : 0.25), y: dua ? 1.0 : 0.98, z: f.x * (dua ? 0 : 0.25) });
  f.y = dua ? 0 : -0.35;
  halakan(f.normalize(), out.putar);
}

type Skrip = Generator<undefined, void, number>;
let skrip: Skrip | null = null;
let sasaran: { t: number; masa: number; dari: Letak; ke: Letak | "bawa" } | null = null;
const kini: Letak = { pos: new Vector3(), putar: new Quaternion() };

function pindah(ke: Letak | "bawa", masa: number) {
  if (!aksi.alat) return;
  const { pos, putar } = aksi.alat;
  sasaran = { t: 0, masa, dari: { pos: pos.clone(), putar: putar.clone() }, ke };
}

function kemasAlat(dt: number) {
  if (!aksi.alat || !sasaran) return;
  sasaran.t = Math.min(1, sasaran.t + dt / sasaran.masa);
  const k = MathUtils.smootherstep(sasaran.t, 0, 1);
  if (sasaran.ke === "bawa") dibawa(kini, aksi.alat.jenis);
  const { pos, putar } = sasaran.ke === "bawa" ? kini : sasaran.ke;
  aksi.alat.pos.lerpVectors(sasaran.dari.pos, pos, k);
  aksi.alat.putar.slerpQuaternions(sasaran.dari.putar, putar, k);
}

function* tunggu(masa: number): Skrip {
  for (let t = 0; t < masa; ) t += yield;
}

/** Langkah kurier di stesen (m/s). */
const LAJU = 1.8;

function* jalan(ke: Titik, hala: Vector3): Skrip {
  const k = kenderaan();
  let laju = 0;
  for (const titik of elakKenderaan(aksi.pos, ke, k, k.badan.w, k.badan.l)) {
    const akhir = titik === ke;
    for (let had = 0; had < 6; ) {
      const dt = yield;
      had += dt;
      const dx = titik.x - aksi.pos.x;
      const dz = titik.z - aksi.pos.z;
      const baki = Math.hypot(dx, dz);
      if (baki < (akhir ? 0.015 : 0.12)) break;
      laju = Math.min(LAJU, laju + 6 * dt, akhir ? 0.25 + baki * 4 : LAJU);
      const langkah = Math.min(baki, laju * dt);
      aksi.pos.x += (dx / baki) * langkah;
      aksi.pos.z += (dz / baki) * langkah;
      aksi.laju = langkah / dt;
      aksi.arah = akhir && baki < 0.3 ? Math.atan2(hala.x, hala.z) : Math.atan2(dx, dz);
    }
  }
  aksi.laju = 0;
  aksi.arah = Math.atan2(hala.x, hala.z);
}

/** Capai alat di tempatnya, kemudian angkat. */
function* ambil(p: Letak, jenis: JenisAlat): Skrip {
  aksi.alat = { jenis, pos: p.pos.clone(), putar: p.putar.clone() };
  sasaran = null;
  aksi.pegang = true;
  yield* tunggu(0.38);
  pindah("bawa", 0.5);
  yield* tunggu(0.3);
}

function* bukaKenderaan(jenis: JenisAlat, sisi: number): Skrip {
  Object.assign(bukaan, { jenis, sisi });
  if (bawahPelana(jenis)) {
    tuju.pelana = 1;
    yield* tunggu(MASA_BUKA);
  }
  if (jenis !== "bateri") {
    tuju.penutup = 1;
    yield* tunggu(MASA_BUKA * 0.8);
  }
}
function* tutupKenderaan(): Skrip {
  if (tuju.penutup) {
    tuju.penutup = 0;
    yield* tunggu(MASA_BUKA * 0.8);
  }
  if (tuju.pelana) {
    tuju.pelana = 0;
    yield* tunggu(MASA_BUKA);
  }
}
/** Sisi kenderaan yang menghadap titik ini: 1 kiri, −1 kanan. */
export const sisiDari = (p: Titik) => {
  const { x, z, heading } = s.motor;
  return (p.x - x) * Math.cos(heading) - (p.z - z) * Math.sin(heading) < 0 ? -1 : 1;
};

/** Pembaca kad di muka pam yang menghadap kurier, di sebelah pemegang muncung. */
export function pembacaKad(p: Punca): Letak {
  const keDalam = p.luar.clone().negate();
  const pos = p.pos
    .clone()
    .addScaledVector(p.luar, -0.04)
    .add({ x: keDalam.z * -0.17, y: 0.2, z: keDalam.x * 0.17 });
  return { pos, putar: halakan(keDalam.setY(0.25).normalize()) };
}

/** Keluarkan telefon, sentuh pembaca, kemudian simpan. */
function* sentuhBayar(p: Punca): Skrip {
  const f = hadapan(aksi.arah);
  const poket = aksi.pos
    .clone()
    .addScaledVector(f, 0.12)
    .add({ x: -f.z * 0.24, y: 0.86, z: f.x * 0.24 });
  const baca = pembacaKad(p);
  const putar = halakan(f.clone().setY(-0.6).normalize());
  aksi.alat = { jenis: "telefon", pos: poket.clone(), putar: putar.clone() };
  aksi.pegang = true;
  sasaran = null;
  pindah({ pos: baca.pos.clone().addScaledVector(p.luar, 0.06), putar: baca.putar }, 0.5);
  yield* tunggu(0.8);
  skrinPam.diterima = true;
  bipPengimbas();
  yield* tunggu(0.3);
  pindah({ pos: poket, putar }, 0.4);
  yield* tunggu(0.42);
  aksi.alat = null;
  aksi.pegang = false;
}

/** Hulurkan wang kepada pekerja yang sudah sampai. Palsu jika tiada yang datang. */
function* bayarTunai(sisi: number): Skrip {
  const { x, z } = STESEN_MINYAK.position;
  const kePekerja = new Vector3(0, 0, 1);
  yield* jalan({ x: x + sisi * TERIMA.x, z: z + TERIMA.z - 0.82 }, kePekerja);
  for (let t = 0; t < 4 && pekerja.orang.babak !== "terima"; ) t += yield;
  if (pekerja.orang.babak !== "terima") return;
  const putar = halakan(kePekerja);
  const beri = new Vector3(x + sisi * TERIMA.x, 1.16, z + TERIMA.z - 0.42);
  const poket = (arah: number) =>
    new Vector3(x + sisi * TERIMA.x - arah * 0.22, 0.86, z + TERIMA.z - (arah > 0 ? 0.72 : 0.1));
  aksi.alat = { jenis: "wang", pos: poket(1), putar: putar.clone() };
  aksi.pegang = true;
  sasaran = null;
  pindah({ pos: beri, putar }, 0.5);
  yield* tunggu(0.75);
  pekerja.wang = true;
  aksi.pegang = false;
  skrinPam.diterima = true;
  yield* tunggu(0.12);
  pindah({ pos: poket(-1), putar }, 0.5);
  yield* tunggu(0.55);
  aksi.alat = null;
  pekerja.wang = false;
}

const letakBelum = (belum: number) => useIsian.setState({ belum });

function* hos(p: Punca): Skrip {
  const keDalam = p.luar.clone().negate();
  if (p.jenis === "palam") useIsian.setState({ menyambung: true });
  yield* jalan(berdiri(p, keDalam, 0.18), keDalam);
  // Ada pekerja: wang dihulur selepas isian. Jika tidak, telefon disentuh pada pembaca sebelum mengisi.
  const sisi = Math.sign(p.pos.x - STESEN_MINYAK.position.x);
  const minyak = p.jenis === "muncung";
  const tunai = minyak && bolehTerima(pekerja.orang, sisi, kenderaanDiPam());
  if (tunai) pekerja.panggil = sisi;
  else if (minyak && !skrinPam.diterima) yield* sentuhBayar(p);
  yield* ambil(p, p.jenis);
  const l = lubang(p.jenis, p.pos);
  yield* jalan(berdiri(l, l.hala, 0.16), l.hala);
  yield* bukaKenderaan(p.jenis, sisiDari(l.pos));
  aksi.tunduk = l.pos.y < 0.95 ? 0.75 : 0.35;
  pindah(l, 0.55);
  yield* tunggu(0.75);
  if (p.jenis === "muncung") {
    const kadar = MathUtils.clamp(useIsian.getState().belum / 2.6, 1.6, 40);
    // Aliran setiap bingkai dikumpul dahulu: panel hanya dilukis semula setiap 0.04 L.
    let senyap = 0;
    for (let alir = 0; useIsian.getState().belum > 0; ) {
      const dt = yield;
      alir += kadar * dt;
      senyap -= dt;
      if (senyap <= 0) {
        bunyiAlir();
        senyap = SELA_ALIR;
      }
      const { belum } = useIsian.getState();
      if (alir < 0.04 && alir < belum) continue;
      const masuk = Math.min(alir, belum);
      skrinPam.liter += masuk;
      letakBelum(belum - masuk);
      alir = 0;
    }
    yield* tunggu(0.25);
  } else {
    useIsian.setState({ menyambung: false });
    bunyiKlik();
    aksi.pegang = false;
    aksi.tunduk = 0;
    yield* tunggu(0.6);
    while (useCharging.getState().charging) yield;
    aksi.tunduk = 0.6;
    aksi.pegang = true;
    yield* tunggu(0.4);
  }
  pindah("bawa", 0.5);
  aksi.tunduk = 0;
  yield* tunggu(0.4);
  yield* tutupKenderaan();
  yield* jalan(berdiri(p, keDalam, 0.18), keDalam);
  pindah(p, 0.5);
  yield* tunggu(0.55);
  aksi.pegang = false;
  aksi.alat = null;
  if (tunai) {
    yield* bayarTunai(sisi);
    if (!skrinPam.diterima) {
      yield* jalan(berdiri(p, keDalam, 0.18), keDalam);
      yield* sentuhBayar(p);
    }
    pekerja.panggil = 0;
  }
  yield* tunggu(0.35);
}

const TURUN = new Vector3(0, -0.3, 0);

/** Bateri lama masuk ke slot kosong; bateri penuh diambil dari pintu di sebelahnya. */
function* bateri(p: Punca): Skrip {
  const slot = PUNCA.find((st) => st.punca.includes(p))?.punca ?? [p];
  const kosong = slot.indexOf(p);
  const penuh = (kosong + 1) % slot.length;
  const keDalam = p.luar.clone().negate();
  const masuk = keDalam.clone().multiplyScalar(0.24);
  const l = lubang("bateri", aksi.pos);
  const diKenderaan = berdiri(l, l.hala, 0);
  const beralih = (a: Letak, anjak: Vector3): Letak => ({ pos: a.pos.clone().add(anjak), putar: a.putar });
  const muncul = (a: Letak) => {
    aksi.alat = { jenis: "bateri", pos: a.pos.clone(), putar: a.putar.clone() };
    aksi.pegang = true;
    sasaran = null;
  };

  yield* jalan(diKenderaan, l.hala);
  yield* bukaKenderaan("bateri", sisiDari(l.pos));
  aksi.tunduk = 0.7;
  muncul(beralih(l, TURUN));
  yield* tunggu(0.3);
  pindah(l, 0.5);
  yield* tunggu(0.5);
  pindah("bawa", 0.4);
  aksi.tunduk = 0;
  yield* tunggu(0.3);

  tuju.kabinet[kosong] = 1;
  bukaan.arahan = "letak";
  yield* jalan(berdiri(p, keDalam, 0), keDalam);
  aksi.tunduk = 0.2;
  pindah(p, 0.5);
  yield* tunggu(0.55);
  pindah(beralih(p, masuk), 0.35);
  yield* tunggu(0.4);
  bunyiKlik();
  aksi.alat = null;
  aksi.pegang = false;
  aksi.tunduk = 0;
  tuju.kabinet[kosong] = 0;
  tuju.kabinet[penuh] = 1;
  bukaan.arahan = "ambil";

  const q = slot[penuh];
  yield* jalan(berdiri(q, keDalam, 0), keDalam);
  aksi.tunduk = 0.2;
  muncul(beralih(q, masuk));
  yield* tunggu(0.25);
  pindah(q, 0.35);
  yield* tunggu(0.35);
  pindah("bawa", 0.4);
  aksi.tunduk = 0;
  yield* tunggu(0.3);
  tuju.kabinet[penuh] = 0;
  bukaan.arahan = "siap";

  yield* jalan(diKenderaan, l.hala);
  aksi.tunduk = 0.7;
  pindah(l, 0.5);
  yield* tunggu(0.55);
  pindah(beralih(l, TURUN), 0.4);
  yield* tunggu(0.45);
  bunyiKlik();
  aksi.alat = null;
  aksi.pegang = false;
  aksi.tunduk = 0;
  letakBelum(0);
  yield* tutupKenderaan();
}

let tenaga: { id: string; nilai: number } | null = null;

function pilihPunca(jenis: JenisAlat): Punca | null {
  let dekat: Punca | null = null;
  let jarak = 9;
  for (const st of PUNCA)
    for (const p of st.punca) {
      const d = Math.hypot(p.pos.x - s.pos.x, p.pos.z - s.pos.z);
      if (p.jenis === jenis && d < jarak) [dekat, jarak] = [p, d];
    }
  return dekat;
}

/** Kedudukan pemain semasa aksi bermula. */
const mula = new Vector3();

function tamat() {
  // Kedudukan yang sudah berubah bermakna dunia dipulihkan (menu atau permainan baharu) semasa aksi berjalan.
  if (aksi.hidup && s.pos.equals(mula)) {
    // Kurier kekal di tempat ia kelihatan apabila panel ditutup di tengah aksi.
    const p = resolveCircle({ x: aksi.pos.x, z: aksi.pos.z }, PLAYER_RADIUS, COLLIDERS);
    s.pos.set(p.x, s.pos.y, p.z);
  }
  skrip = null;
  sasaran = null;
  tutupSemua();
  Object.assign(pekerja, { panggil: 0, wang: false });
  Object.assign(aksi, { hidup: false, pegang: false, alat: null, punca: null, tunduk: 0, laju: 0 });
  letakBelum(0);
  const { menyambung, beraksi } = useIsian.getState();
  if (menyambung || beraksi) useIsian.setState({ menyambung: false, beraksi: false });
}

/** Satu langkah aksi; benar selagi aksi ini memiliki badan kurier. */
export function stepAksiStesen(dt: number, arahBadan: number): boolean {
  kemasBukaan(s.onFoot ? dt : 1);
  const { station: pam } = useFuelStation.getState();
  const { station: cas, charging } = useCharging.getState();
  const { vehicles, activeVehicleId } = useGameStateStore.getState();
  const v = activeVehicleOf(vehicles, activeVehicleId);
  if ((!pam && !cas) || !v || !s.onFoot) {
    tenaga = null;
    Object.assign(skrinPam, { punca: null, liter: 0, diterima: false });
    if (aksi.hidup || useIsian.getState().belum > 0) tamat();
    return false;
  }
  const naik = tenaga?.id === v.id ? v.fuel - tenaga.nilai : 0;
  tenaga = { id: v.id, nilai: v.fuel };
  if (naik > 0 && !charging && (pam || cas?.kind === "tukar"))
    useIsian.setState(({ belum }) => ({ belum: belum + naik }));
  if (!skrip && (charging || useIsian.getState().belum > 0)) {
    const jenis = pam ? "muncung" : cas?.kind === "cas" ? "palam" : "bateri";
    const p = pilihPunca(jenis);
    if (!p) {
      letakBelum(0);
      return false;
    }
    if (!aksi.hidup) {
      aksi.pos.copy(s.pos);
      mula.copy(s.pos);
      aksi.arah = arahBadan;
    }
    Object.assign(aksi, { hidup: true, punca: p });
    if (pam) skrinPam.punca = p;
    useIsian.setState({ beraksi: true });
    skrip = jenis === "bateri" ? bateri(p) : hos(p);
    skrip.next(0);
  }
  if (skrip?.next(dt).done) {
    skrip = null;
    aksi.alat = null;
    aksi.punca = null;
    bukaan.arahan = "sedia";
    useIsian.setState({ beraksi: false });
    // Sudah penuh: tiada lagi yang boleh dibuat di panel, jadi kurier terus boleh bergerak.
    if (v.fuel >= v.specs.fuelCapacity) {
      if (pam) useFuelStation.setState({ station: null });
      else stopCharging(true);
    }
  }
  kemasAlat(dt);
  return aksi.hidup;
}

/** Tulang yang diubah sebelum klip dimainkan semula; rupa ringan tidak menulis setiap tulang. */
const sendi = ["shoulder", "elbow", "wrist"] as const;
let asal: { tulang: Object3D; putar: Quaternion }[] = [];
type Orang = { genggam: [number | null, number | null]; tunduk: number };

export function pulihAksi(akar: Object3D) {
  for (const { tulang, putar } of asal) tulang.quaternion.copy(putar);
  asal = [];
  const orang = akar.userData.watak as Orang | undefined;
  if (orang && !aksi.pegang) return;
  orang?.genggam.fill(null);
}

const sasar = new Vector3();
const siku = new Vector3();
const badan = new Quaternion();
const songsang = new Quaternion();
const tapak = new Quaternion();
const sudut = new Euler();

/** Bongkok dan letakkan tangan pada alat, selepas klip dan sebelum bayang dikira. */
export function poseAksi(akar: Object3D) {
  if (!aksi.hidup) return;
  const orang = akar.userData.watak as Orang | undefined;
  const simpan = (nama: string) => {
    const tulang = akar.getObjectByName(nama);
    if (tulang && !orang) asal.push({ tulang, putar: tulang.quaternion.clone() });
    return tulang;
  };
  if (orang) orang.tunduk = aksi.tunduk;
  else if (aksi.tunduk) simpan("spine")?.rotateX(aksi.tunduk * 0.42);
  if (!aksi.pegang || !aksi.alat) return;
  akar.updateWorldMatrix(true, true);
  akar.getWorldQuaternion(badan);
  const { pos, putar, jenis } = aksi.alat;
  const f = hadapan(akar.parent ? aksi.arah : 0);
  for (const sisi of jenis === "bateri" ? [1, -1] : [-1]) {
    const [bahu, lengan, tangan] = sendi.map((n) => simpan(`${n}${sisi}`));
    if (!bahu || !lengan || !tangan) continue;
    if (jenis === "bateri")
      sasar
        .set(sisi * 0.1, -0.02, -0.02)
        .applyQuaternion(badan)
        .add(pos)
        .addScaledVector(f, -0.07);
    else sasar.set(0, 0.015, -0.02).applyQuaternion(putar).add(pos).addScaledVector(f, -0.075);
    akar.localToWorld(siku.set(sisi * 0.6, 0.6, -0.4));
    solveTwoBoneIK(bahu, lengan, tangan, sasar, siku);
    tapak.setFromEuler(sudut.set(-1.45, 0, sisi * 0.2));
    tangan.quaternion.copy(lengan.getWorldQuaternion(songsang).invert().multiply(tapak.premultiply(badan)));
    if (orang) orang.genggam[sisi === 1 ? 0 : 1] = jenis === "bateri" ? 0.3 : 0.85;
  }
}
