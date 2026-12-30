import { assetUrl } from "@/lib/asset-url";
import { useGameStateStore } from "@/store/gamestate";
import { isRaining } from "@/world/daytime";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { playerMutable } from "../player/state";
import { failOrang } from "./WatakKurier";
import { seragam } from "./bahan";
import type { NamaKlip } from "./gerak";
import { Watak, cahayaPelanggan, langkauTersembunyi } from "./orang";
import { JARAK_RINGAN, useOrangJauh } from "./orang-jauh";
import { useSediaShader } from "./sedia-shader";
import { berpenghuni, tempatOrang } from "./tempat-orang";

/** Dua tukang masak menjaga kaunter; selebihnya pelanggan. */
const RUPA = ["chef-l", "chef-p", "awam-p4", "terima-l3", "awam-p3", "awam-l5", "terima-p3"];
const PENJAGA = 2;
const MASUK = 34;
const KELUAR = 44;
const AKSI: (NamaKlip | null)[] = ["minum", "mesej", null, "minum", "telefon", null];

interface Orang {
  w: Watak;
  g: THREE.Group;
  penjaga: boolean;
  tempat: number;
  pudar: number;
  aksi: NamaKlip | null;
  /** Masa yang belum dimainkan oleh orang jauh. */
  baki: number;
}

function Satu({ nama, penjaga, daftar }: { nama: string; penjaga: boolean; daftar: (o: Orang) => () => void }) {
  const orang = useGLTF(assetUrl(failOrang(nama)));
  const gerak = useGLTF(assetUrl(failOrang(`gerak-${nama.split("-")[1][0]}`)));
  const g = useRef<THREE.Group>(null);
  const jauh = useOrangJauh();
  const w = useMemo(() => {
    const watak = new Watak(orang.scene, gerak, { lutsinar: true });
    if (jauh) watak.pasangJauh((jauh[nama] as THREE.Mesh).geometry);
    return watak;
  }, [orang, gerak, jauh, nama]);
  useSediaShader(w.akar);
  useEffect(() => {
    if (!g.current) return;
    langkauTersembunyi(g.current);
    w.hidupkan();
    const keluar = daftar({ w, g: g.current, penjaga, tempat: -1, pudar: 0, aksi: null, baki: 0 });
    return () => {
      keluar();
      w.buang();
    };
  }, [w, penjaga, daftar]);
  return (
    <group ref={g} visible={false}>
      <primitive object={w.akar} />
    </group>
  );
}

/** Tempat yang sedang ditinggalkan disimpan sebagai nombor negatif, supaya orangnya pudar di situ juga. */
const lepaskan = (i: number) => -2 - i;

const pandangan = new THREE.Frustum();
const m = new THREE.Matrix4();
const bola = new THREE.Sphere(new THREE.Vector3(), 1.3);
const kepala = new THREE.Vector3();

/** Pelanggan di kerusi kedai dan gerai, serta penjaga di kaunter. Hiasan sahaja: tiada pelanggar dan tidak dikongsi online. */
export default function Pelanggan() {
  const senarai = useRef<Orang[]>([]);
  const jam = useRef({ t: 0, tunggu: 0, bingkai: 0 });
  const daftar = useMemo(
    () => (o: Orang) => {
      senarai.current.push(o);
      return () => {
        senarai.current = senarai.current.filter((x) => x !== o);
      };
    },
    [],
  );
  useFrame(({ camera }, delta) => {
    const j = jam.current;
    j.t += delta;
    j.tunggu -= delta;
    j.bingkai++;
    const p = playerMutable.pos;
    const jarak = (i: number) => Math.hypot(tempatOrang[i].x - p.x, tempatOrang[i].z - p.z);
    if (j.tunggu <= 0) {
      j.tunggu = 0.4;
      const { worldMinutes, settings } = useGameStateStore.getState();
      const ada = new Set(berpenghuni(tempatOrang, worldMinutes, isRaining(settings.rainMode, worldMinutes)));
      for (const o of senarai.current)
        if (o.tempat >= 0 && (jarak(o.tempat) > KELUAR || !ada.has(o.tempat))) o.tempat = lepaskan(o.tempat);
      const diambil = new Set(senarai.current.map((o) => o.tempat));
      const dekat = [...ada].filter((i) => !diambil.has(i) && jarak(i) < MASUK).sort((a, b) => jarak(a) - jarak(b));
      for (const i of dekat) {
        const penjaga = tempatOrang[i].jenis === "penjaga";
        const o = senarai.current.find((x) => x.tempat < 0 && x.pudar === 0 && x.penjaga === penjaga);
        if (!o) continue;
        const t = tempatOrang[i];
        o.tempat = i;
        o.aksi = AKSI[(i * 7) % AKSI.length];
        o.g.position.set(t.x, t.y, t.z);
        o.g.rotation.y = t.arah;
        o.w.letak();
      }
    }
    camera.updateMatrixWorld();
    pandangan.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const [n, o] of senarai.current.entries()) {
      o.pudar = THREE.MathUtils.clamp(o.pudar + (o.tempat >= 0 ? delta : -delta) / 0.5, 0, 1);
      bola.center.copy(o.g.position).y += 0.8;
      o.g.visible = o.pudar > 0 && pandangan.intersectsSphere(bola);
      if (!o.g.visible) continue;
      o.baki += delta;
      // Orang jauh dikemas kini pada separuh atau satu pertiga kadar bingkai.
      const jauh = camera.position.distanceTo(bola.center);
      const selang = o.pudar < 1 || jauh < 12 ? 1 : jauh < 24 ? 2 : 3;
      if ((j.bingkai + n) % selang) continue;
      const t = tempatOrang[o.tempat >= 0 ? o.tempat : lepaskan(o.tempat)];
      if (!t) continue;
      // Dua orang di meja yang sama berbual bergilir-gilir.
      const kawan = o.penjaga
        ? undefined
        : senarai.current.find(
            (x) => x !== o && !x.penjaga && x.tempat >= 0 && x.g.position.distanceTo(o.g.position) < 1.7,
          );
      const giliran = !!kawan && Math.floor(j.t / 3.4) % 2 === (n < senarai.current.indexOf(kawan) ? 0 : 1);
      const pemain = playerMutable.onFoot && Math.hypot(p.x - t.x, p.z - t.z) < 5;
      const duduk = t.jenis === "duduk" || t.jenis === "duduk-luar";
      o.w.kemas(o.baki, {
        mod: duduk ? "duduk" : "kaki",
        tegak: duduk,
        aksi: kawan ? (giliran ? "cakap" : "dengar") : duduk ? o.aksi : null,
        bercakap: giliran,
        senyum: kawan ? 0.45 : pemain ? 0.4 : 0.1,
        pandang: kawan
          ? kepala.copy(kawan.g.position).setY(t.y + 1.2)
          : pemain
            ? kepala.set(p.x, t.y + 1.6, p.z)
            : null,
        tanah: () => t.y,
      });
      // Lampu kedai dilukis sebagai pancaran pada dinding, jadi orang di dalamnya menerima bahagiannya di sini.
      const kedai = t.jenis === "duduk-luar" ? "luar" : "dalam";
      const lampu = kedai === "luar" ? 0.12 : 0.34;
      o.w.cahayaDalam.setRGB(1, 0.93, 0.8).multiplyScalar(seragam.lampu.value * lampu);
      cahayaPelanggan[kedai].copy(o.w.cahayaDalam);
      o.w.siapkanTangan(false);
      o.w.kelegapan(o.pudar);
      o.w.bayang(jauh < 18);
      o.w.jauhkan(jauh > JARAK_RINGAN && o.pudar === 1, kedai);
      o.baki = 0;
    }
  });
  return (
    <group name="pelanggan">
      {RUPA.map((nama, i) => (
        <Suspense key={nama} fallback={null}>
          <Satu nama={nama} penjaga={i < PENJAGA} daftar={daftar} />
        </Suspense>
      ))}
    </group>
  );
}
