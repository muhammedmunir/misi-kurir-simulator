import { useGameStateStore } from "@/store/gamestate";
import { dayPhase } from "@/world/daytime";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useState } from "react";
import * as THREE from "three";
import { sunlightView } from "../Atmosphere";
import { setWindowNight } from "../merged-model";
import { playerState } from "../player/world-state";
import { markShadows } from "../shadow-marks";
import { gust } from "../streetscape";
import { setSurface } from "../surface-lift";
import { worldLamps } from "../world-lamps";
// Muat turun kereta bermula bersama dunia, bukan selepas Rapier siap.
import "./armada";
import { pengurus, seragam } from "./bahan";
import { Cahaya, pasangShader } from "./cahaya";
import { type Jalan, buatJalan } from "./jalan";
import { buatBanjaran } from "./latar";
import { buatPasca } from "./pasca";
import { buatPetaTanah, tinggiPermukaan } from "./peta-tanah";
import { semaiJenis } from "./pokok";
import { Rumput } from "./rumput";
import { sasaranLukis } from "./sedia-shader";
import { susunShader } from "./susun-shader";
import { susunTumbuhan } from "./susun-tumbuhan";
import { buatTanah, pasangPeta } from "./tanah";
import { sedia } from "./vendor/ez-tree";
import { basahPada, mendungPada, suasanaPada } from "./waktu";

pasangShader();

const WAJIB = ["character-courier", "player-vehicle", "kereta-parkir", "trafik"];
const HAD_TUNGGU = 8000;

function tirai() {
  const t = document.createElement("output");
  t.className = "tirai-dunia";
  t.textContent = "Menyediakan dunia…";
  document.body.append(t);
  return {
    maju: (siap: number, semua: number) => {
      t.textContent = `Menyediakan dunia… ${Math.round((siap / Math.max(1, semua)) * 100)}%`;
    },
    buka: () => {
      t.classList.add("terbuka");
      window.setTimeout(() => t.remove(), 700);
    },
    buang: () => t.remove(),
  };
}

function bina(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
  const akar = new THREE.Group();
  akar.name = "dunia-realistik";
  const peta = buatPetaTanah();
  pasangPeta(peta);
  const cahaya = new Cahaya(gl, scene, worldLamps());
  const jalan: Jalan = buatJalan();
  const rumput = new Rumput();
  const jenis = semaiJenis(gl);
  const susunan = susunTumbuhan(peta);
  for (const n of Object.keys(jenis) as (keyof typeof jenis)[]) {
    jenis[n].tanam(susunan[n]);
    akar.add(jenis[n].kumpulan);
  }
  const tanah = buatTanah();
  // Permukaan rata hanya menerima bayang.
  for (const g of [tanah, jalan.kumpulan]) g.userData.noCastShadow = true;
  akar.add(cahaya.kumpulan, jalan.kumpulan, tanah, rumput.kumpulan, buatBanjaran());
  jalan.tanpaPantulan.push(rumput.kumpulan);
  scene.add(akar);
  const pasca = buatPasca(gl, scene, camera);
  return { akar, cahaya, jalan, rumput, jenis, pasca };
}
type Dunia = ReturnType<typeof bina>;

/** Gambar pokok jauh dirakam semasa membina, jadi tekstur pokok mesti dimuat dahulu. */
export async function muatDunia() {
  await sedia;
  return { default: DuniaRealistik };
}

/** Rupa baharu: langit, cahaya, tanah, jalan, tumbuhan dan pasca-proses. Mengambil alih lukisan daripada R3F. */
export function DuniaRealistik() {
  const { gl, scene } = useThree();
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const [dunia, setDunia] = useState<Dunia | null>(null);
  const [keadaan] = useState(() => ({
    masa: 0,
    siap: false,
    minit: Number.NaN,
    mendung: 0,
    basah: 0,
    lampu: 0,
    tanda: Number.NEGATIVE_INFINITY,
    dilihat: new WeakSet<THREE.Object3D>(),
  }));

  useEffect(() => {
    const layar = tirai();
    let hidup = true;
    scene.fog = new THREE.FogExp2("#93a5b2", 0.004);
    scene.background = null;
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = THREE.PCFSoftShadowMap;
    camera.near = 0.15;
    camera.far = 1600;
    camera.updateProjectionMatrix();
    pengurus.onProgress = (_url, siap, semua) => layar.maju(siap, semua);
    const d = bina(gl, scene, camera);
    setSurface(tinggiPermukaan);
    setDunia(d);
    const susun = () => susunShader(gl, scene, camera, null, d.pasca.komposer.renderTarget1);
    // Rumput dan warna pokok baharu wujud selepas kemas kini pertama; shadernya bergantung pada kedua-duanya.
    const kemasTumbuhan = () => {
      d.rumput.kemas(camera);
      for (const j of Object.values(d.jenis)) j.kemas(camera);
    };
    // Shader disusun serentak dengan muat turun tekstur, selepas bingkai pertama menetapkan cahaya sekitar.
    const awal = new Promise((r) => window.setTimeout(r, 100)).then(() => {
      if (!hidup) return;
      kemasTumbuhan();
      return susun();
    });
    // Model GLB tidak dijejak oleh `pengurus`: tunggu yang wajib ada. Orang yang masuk kemudian menyediakan shader sendiri.
    const lengkap = async () => {
      const tamat = performance.now() + HAD_TUNGGU;
      let lama = 0;
      for (let i = 1; hidup && performance.now() < tamat; i++) {
        let n = 0;
        const belum = new Set(WAJIB);
        scene.traverse((o) => {
          n++;
          belum.delete(o.name);
        });
        if (belum.size === 0) break;
        // Susun model yang baru tiba sementara yang lain masih dimuat turun.
        if (n !== lama && i % 6 === 0) {
          lama = n;
          susun();
        }
        await new Promise((r) => window.setTimeout(r, 25));
      }
    };
    let bermula = false;
    const mula = async () => {
      if (bermula) return;
      bermula = true;
      d.cahaya.segarkan();
      await Promise.all([awal, lengkap()]);
      if (!hidup) return;
      sasaranLukis.current = d.pasca.komposer.renderTarget1;
      kemasTumbuhan();
      await susun();
      if (!hidup) return;
      // Bingkai percubaan di sebalik tirai: tekstur, bayang dan pasca-proses dihantar ke GPU.
      d.jalan.kemas(gl, scene, camera);
      d.pasca.lukis(0, 0);
      keadaan.siap = true;
      layar.buka();
    };
    pengurus.onLoad = mula;
    return () => {
      hidup = false;
      sasaranLukis.current = null;
      setSurface(null);
      pengurus.onLoad = () => {};
      layar.buang();
      scene.remove(d.akar);
      d.cahaya.buang();
      d.jalan.buang();
      d.rumput.buang();
      for (const j of Object.values(d.jenis)) j.buang();
      d.pasca.buang();
      scene.fog = null;
    };
  }, [gl, scene, camera, keadaan]);

  useFrame((_, delta) => {
    if (!dunia) return;
    const k = keadaan;
    const dt = Math.min(delta, 0.1);
    k.masa += dt;
    const { worldMinutes: minit, settings } = useGameStateStore.getState();
    const { rainMode } = settings;
    // Masa yang melompat (simpanan dimuat, tidur) terus mengambil keadaan baharu.
    const lompat = !(Math.abs(minit - k.minit) < 30);
    k.minit = minit;
    const sasarMendung = mendungPada(rainMode, minit);
    // Tetapan hujan yang diubah terus tetap beralih beransur-ansur.
    k.mendung = lompat ? sasarMendung : THREE.MathUtils.damp(k.mendung, sasarMendung, 0.8, dt);
    const sasarBasah = basahPada(rainMode, minit);
    if (lompat) k.basah = sasarBasah;
    k.basah += THREE.MathUtils.clamp(sasarBasah - k.basah, -dt / 20, dt / 8);
    const lampu = dayPhase(minit).lampsOn ? 1 : 0;
    k.lampu = lompat ? lampu : THREE.MathUtils.damp(k.lampu, lampu, 1.6, dt);
    if (k.lampu < 0.004) k.lampu = 0;

    const p = playerState.getPosition();
    const hujan = rainMode === "on" || (rainMode === "auto" && minit >= 960 && minit < 1020) ? 1 : 0;
    seragam.masa.value = k.masa;
    seragam.basah.value = k.basah;
    seragam.hujan.value = THREE.MathUtils.damp(seragam.hujan.value, hujan, 0.7, dt);
    seragam.lampu.value = k.lampu;
    seragam.angin.value = THREE.MathUtils.damp(seragam.angin.value, hujan ? 2.1 : 1, 0.6, dt);
    seragam.pemain.value.set(p.x, p.y, p.z);
    gust.value = hujan ? 2.7 : 1;

    const suasana = suasanaPada(minit, k.mendung);
    dunia.cahaya.kemas(suasana, minit, camera, p, k.lampu, k.masa);
    dunia.cahaya.jauh.shadow.updateMatrices(dunia.cahaya.jauh);
    sunlightView.copy(dunia.cahaya.jauh.shadow.getFrustum());
    if (k.masa - k.tanda > 0.5) {
      k.tanda = k.masa;
      setWindowNight(lampu > 0, minit);
      markShadows(scene, true, k.dilihat);
    }
  });

  useFrame(() => {
    if (!dunia || !keadaan.siap) return;
    dunia.rumput.kemas(camera);
    for (const j of Object.values(dunia.jenis)) j.kemas(camera);
    dunia.jalan.kemas(gl, scene, camera);
    dunia.pasca.lukis(keadaan.masa, seragam.lampu.value);
  }, 1);

  return null;
}
