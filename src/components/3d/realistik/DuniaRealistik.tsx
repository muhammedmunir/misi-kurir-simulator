import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { LANGKAH_CAHAYA, maju, mulaMuat, siapMuat } from "@/store/muat";
import { JAM_PENTAS, usePentas } from "@/store/pentas";
import { CHARGE_STATIONS } from "@/vehicles/charge-stations";
import { FUEL_STATIONS } from "@/vehicles/fuel-stations";
import { dayPhase } from "@/world/daytime";
import { INDUSTRIAL_ZONES } from "@/world/industrial";
import { useProgress } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useState } from "react";
import * as THREE from "three";
import { sunlightView } from "../Atmosphere";
import { setWindowNight } from "../merged-model";
import { neighbourhoods } from "../neighbourhood";
import { tambahPelanggar } from "../player/colliders";
import { gayaTopiPemain } from "../player/topi-pemain";
import { playerState } from "../player/world-state";
import { TELEFON, TELEFON_JIMAT, bacaPilihanRupa, tamatCuba, tandaLambat, tandaSusun } from "../rupa";
import { adaSalji } from "../salji";
import { markShadows } from "../shadow-marks";
import { gust } from "../streetscape";
import { pasangRumput, setSurface } from "../surface-lift";
import { worldLamps } from "../world-lamps";
import { cerminSisi } from "./cermin";
// Muat turun kereta bermula bersama dunia, bukan selepas babak dipasang.
import "./armada";
import { susunSelari, susunShader } from "../susun-shader";
import { pengurus, seragam } from "./bahan";
import { Cahaya, pasangShader } from "./cahaya";
import { CuacaDekat } from "./cuaca-dekat";
import { Haiwan } from "./haiwan";
import { type Jalan, buatJalan } from "./jalan";
import { buatJalanContoh } from "./jalan-contoh";
import { buatBanjaran } from "./latar";
import { buatMercuNegara } from "./mercu-negara";
import { ARAS as ARAS_KOMPUTER, ARAS_TELEFON, HAD_TELEFON, JULAT, NISBAH_KANVAS, PengawalMutu, arasMula } from "./mutu";
import { contohWatak } from "./orang";
import { buatPasca } from "./pasca";
import { bacaPeta, buatPetaTanah, tinggiPermukaan } from "./peta-tanah";
import { semaiJenis } from "./pokok";
import { Rumput } from "./rumput";
import { hantarTekstur, sasaranLukis } from "./sedia-shader";
import { batangPokok, susunTumbuhan } from "./susun-tumbuhan";
import { buatTanah, pasangPeta } from "./tanah";
import { contohTopi } from "./topi";
import { sedia } from "./vendor/ez-tree";
import { basahPada, mendungPada, suasanaPada } from "./waktu";

pasangShader();

const ARAS = TELEFON ? ARAS_TELEFON : ARAS_KOMPUTER;

/** Telefon: pantulan pada jalan basah hanya memerlukan langit, bangunan, pokok dan kenderaan yang bergerak. */
const TIDAK_DIPANTUL = TELEFON
  ? ["tanah-realistik", "banjaran", "mercu-negara", "pejalan-kaki", "kereta-parkir", "pameran"]
  : [];
const WAJIB = ["character-courier", "player-vehicle", "kereta-parkir", "trafik"];
/** Muat turun yang langsung tidak bergerak selama ini dianggap tersangkut. */
const HAD_SEKAT_MS = 45_000;
/** Selepas ini semua tekstur dan orang sudah dimuat: halaman tidak lagi berisiko ditutup kerana memori. */
const MASA_STABIL = 25;
/** Dua lampu limpah di hadapan gudang, dalam kolam lampu jalan yang sama. */
const LAMPU_GUDANG = [13.5, 26.5].map((x) => ({ x, z: 13, rotY: Math.PI, warna: "#ffe3bd", kuat: 0.62 }));
/** Lampu kanopi stesen dan lampu limpah dok kilang. */
const LAMPU_KERJA = [
  ...FUEL_STATIONS.flatMap(({ position: p }) =>
    [-3, 3].map((x) => ({ x: p.x + x, z: p.z, rotY: 0, warna: "#fff0d0" })),
  ),
  ...CHARGE_STATIONS.map(({ position: p }) => ({ x: p.x, z: p.z, rotY: 0, warna: "#e4f7ee", kuat: 0.8 })),
  ...INDUSTRIAL_ZONES.flatMap(({ lot }) =>
    lot ? [-6, 6].map((x) => ({ x: lot.x + x, z: lot.z - 8.5, rotY: Math.PI, warna: "#ffe3bd", kuat: 0.7 })) : [],
  ),
  // Gerai, kedai dan surau di pinggir bandar, serta depot kontena.
  ...neighbourhoods
    .filter(([, , jenis]) => jenis === "gerai" || jenis === "kedai" || jenis === "surau")
    .map(([x, z]) => ({ x, z: z + 1.5, rotY: 0, warna: "#ffe3bd", kuat: 0.55 })),
  ...[
    [184, -10],
    [200, -8],
    [200, -26],
  ].map(([x, z]) => ({ x, z, rotY: 0, warna: "#ffe3bd", kuat: 0.7 })),
];

function bina(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
  const akar = new THREE.Group();
  akar.name = "dunia-realistik";
  const peta = buatPetaTanah();
  pasangPeta(peta);
  const cahaya = new Cahaya(gl, scene, [...worldLamps(), ...LAMPU_GUDANG, ...LAMPU_KERJA]);
  const jalan: Jalan = buatJalan();
  const rumput = new Rumput(peta);
  const jenis = semaiJenis(gl);
  const susunan = susunTumbuhan(peta);
  tambahPelanggar(batangPokok(susunan));
  for (const n of Object.keys(jenis) as (keyof typeof jenis)[]) {
    jenis[n].tanam(susunan[n]);
    akar.add(jenis[n].kumpulan);
  }
  const tanah = buatTanah(jalan.cahayaCermin);
  // Permukaan rata hanya menerima bayang.
  for (const g of [tanah, jalan.kumpulan]) g.userData.noCastShadow = true;
  /** Bunyi tapak kaki: rumput atau tanah di bawah titik ini, bukan aspal, simen atau lantai. */
  const rumputPada = (x: number, z: number) =>
    tinggiPermukaan(x, z) < 0.025 && bacaPeta(peta, x, z, 0) < 0.4 && bacaPeta(peta, x, z, 3) < 0.4;
  const cuaca = new CuacaDekat(adaSalji() ? [] : [...susunan.hujan, ...susunan.angsana]);
  const haiwan = new Haiwan();
  const contoh = buatJalanContoh();
  akar.add(
    cahaya.kumpulan,
    jalan.kumpulan,
    tanah,
    rumput.kumpulan,
    buatBanjaran(),
    buatMercuNegara(),
    cuaca.kumpulan,
    haiwan.kumpulan,
  );
  akar.add(contoh.kumpulan);
  jalan.tanpaPantulan.push(tanah, rumput.kumpulan, cuaca.kumpulan, haiwan.kumpulan);
  scene.add(akar);
  const pasca = buatPasca(gl, scene, camera);
  const maklumat = gl.getContext().getExtension("WEBGL_debug_renderer_info");
  const pelukis = maklumat ? String(gl.getContext().getParameter(maklumat.UNMASKED_RENDERER_WEBGL)) : "";
  const mutu = new PengawalMutu(arasMula(pelukis), TELEFON ? HAD_TELEFON : undefined);
  const dunia = { akar, cahaya, jalan, rumput, jenis, pasca, mutu, cuaca, haiwan, contoh, rumputPada };
  pakaiMutu(dunia);
  return dunia;
}

function pakaiMutu({
  cahaya,
  rumput,
  pasca,
  mutu,
}: { cahaya: Cahaya; rumput: Rumput; pasca: ReturnType<typeof buatPasca>; mutu: PengawalMutu }) {
  const a = ARAS[mutu.aras];
  cahaya.mutu(a);
  rumput.padat(a.rumput);
  pasca.mutu({ ...a, bloom: a.bloom && useGameStateStore.getState().settings.bloom !== false });
  seragam.dekatPokok.value = a.pokok;
}

/** Kanvas kekal pada resolusi skrin; hanya dunia dilukis lebih kecil, kemudian dibesarkan oleh pasca-proses. */
function saizKanvas(gl: THREE.WebGLRenderer) {
  // R3F menetapkan semula nisbah piksel apabila kanvas dipasang semula, jadi ia disemak setiap bingkai.
  const nisbah = Math.min(
    TELEFON_JIMAT ? NISBAH_KANVAS.telefonJimat : TELEFON ? NISBAH_KANVAS.telefon : NISBAH_KANVAS.komputer,
    Math.max(1, window.devicePixelRatio),
  );
  if (Math.abs(gl.getPixelRatio() - nisbah) > 0.001) gl.setPixelRatio(nisbah);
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
    bingkai: 0,
    minit: Number.NaN,
    ayun: 0,
    mendung: 0,
    basah: 0,
    lampu: 0,
    pendar: undefined as boolean | undefined,
    diberitahu: false,
    stabil: false,
    tanda: Number.NEGATIVE_INFINITY,
    dilihat: new WeakSet<THREE.Object3D>(),
  }));

  useEffect(() => {
    mulaMuat();
    let hidup = true;
    scene.fog = new THREE.FogExp2("#93a5b2", 0.004);
    scene.background = null;
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = TELEFON ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    camera.near = 0.15;
    camera.far = 1600;
    camera.updateProjectionMatrix();
    pengurus.onProgress = (_url, siap, semua) => maju((0.7 * siap) / Math.max(1, semua));
    // Log shader memaksa CPU menunggu GPU; ia hanya berguna semasa membangunkan.
    gl.debug.checkShaderErrors = import.meta.env.DEV;
    const d = bina(gl, scene, camera);
    setSurface(tinggiPermukaan);
    pasangRumput(d.rumputPada);
    setDunia(d);
    if (import.meta.env.DEV) Object.assign(window, { __dunia: { ...d, gl } });
    const susun = () => susunShader(gl, scene, camera, null, d.pasca.komposer.renderTarget1);
    // Rumput dan warna pokok baharu wujud selepas kemas kini pertama; shadernya bergantung pada kedua-duanya.
    const kemasTumbuhan = () => {
      d.rumput.kemas(camera);
      for (const j of Object.values(d.jenis)) j.kemas(camera);
    };
    // Shader disusun serentak dengan muat turun tekstur, selepas bingkai pertama menetapkan cahaya sekitar.
    // Pada telefon bingkai itu boleh lewat; shader yang disusun tanpanya terbuang dan disusun sekali lagi.
    const adaSekitar = async () => {
      do await new Promise((r) => window.setTimeout(r, 25));
      while (hidup && !scene.environment);
    };
    const awal = adaSekitar().then(() => {
      if (!hidup) return;
      kemasTumbuhan();
      // Pasca-proses dahulu: selepas shader dunia beratur, ia menunggu di belakang semuanya dan menyekat dua saat.
      d.pasca.panaskan();
      const sasaran = d.pasca.komposer.renderTarget1;
      susunShader(gl, contohWatak(), camera, scene, sasaran);
      // Tiada aras telefon yang memakai AO, jadi shadernya tidak pernah diperlukan di situ.
      if (!ARAS[d.mutu.aras].ao && ARAS.some((a) => a.ao))
        susunShader(gl, d.pasca.meshAo(), new THREE.Camera(), new THREE.Scene(), sasaran);
      return susun();
    });
    // Model GLB dan tekstur orang tidak dijejak oleh `pengurus`: tunggu semuanya, supaya tiada muat turun selepas menu dibuka.
    const lengkap = async () => {
      let bergerak = performance.now();
      let tiba = -1;
      let lama = 0;
      let senyap = 0;
      for (let i = 1; hidup && performance.now() - bergerak < HAD_SEKAT_MS; i++) {
        const { active, loaded, progress } = useProgress.getState();
        if (loaded !== tiba) {
          tiba = loaded;
          bergerak = performance.now();
          maju(0.75 + (0.13 * progress) / 100);
        }
        senyap = active ? 0 : senyap + 1;
        let n = 0;
        const belum = new Set(WAJIB);
        scene.traverse((o) => {
          n++;
          belum.delete(o.name);
        });
        if (belum.size === 0 && senyap > 6) break;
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
      maju(0.75, "Menghantar kenderaan ke jalan");
      await lengkap();
      if (!hidup) return;
      sasaranLukis.current = d.pasca.komposer.renderTarget1;
      kemasTumbuhan();
      maju(0.88, LANGKAH_CAHAYA);
      tandaSusun(true);
      const topi = contohTopi(gayaTopiPemain());
      const shader = Promise.all([awal, susun(), susunShader(gl, topi, camera, scene, sasaranLukis.current)]);
      // Tekstur dihantar sementara menunggu shader, bukan sekali gus dalam bingkai pertama. Pada GPU yang menyusun
      // dalam gilirannya sendiri, tekstur menunggu di belakang shader dan membekukan halaman, jadi ia dihantar kemudian.
      if (!susunSelari(gl)) await shader;
      if (!hidup) return;
      await Promise.all([shader, hantarTekstur(gl, scene).then(() => hantarTekstur(gl, topi))]);
      if (!hidup) return;
      // Bingkai percubaan di sebalik skrin muat: tekstur, bayang dan pasca-proses dihantar ke GPU.
      d.jalan.kemas(gl, scene, camera);
      d.pasca.lukis(0, 0);
      keadaan.siap = true;
      tandaSusun(false);
      siapMuat();
    };
    pengurus.onLoad = mula;
    return () => {
      hidup = false;
      tandaSusun(false);
      sasaranLukis.current = null;
      setSurface(null);
      pengurus.onLoad = () => {};
      scene.remove(d.akar);
      d.cahaya.buang();
      d.jalan.buang();
      d.rumput.buang();
      d.cuaca.buang();
      d.haiwan.buang();
      d.contoh.buang();
      pasangRumput(null);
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
    const { worldMinutes, settings } = useGameStateStore.getState();
    const { rainMode } = settings;
    const pentas = usePentas.getState().aktif;
    const minit = pentas ? JAM_PENTAS : worldMinutes;
    // Dari menu ke permainan, matahari bergerak ke jam sebenar sepanjang ayunan kamera.
    k.ayun = pentas ? 1 : settings.reducedMotion ? 0 : Math.max(0, k.ayun - dt / 1.9);
    const langit = THREE.MathUtils.lerp(minit, JAM_PENTAS, THREE.MathUtils.smoothstep(k.ayun, 0, 1));
    // Masa yang melompat (simpanan dimuat, tidur) terus mengambil keadaan baharu.
    const lompat = !(Math.abs(minit - k.minit) < 30);
    k.minit = minit;
    const sasarMendung = adaSalji() ? 0.55 : mendungPada(rainMode, minit);
    // Tetapan hujan yang diubah terus tetap beralih beransur-ansur.
    k.mendung = lompat ? sasarMendung : THREE.MathUtils.damp(k.mendung, sasarMendung, 0.8, dt);
    const sasarBasah = adaSalji() ? 0 : basahPada(rainMode, minit);
    if (lompat) k.basah = sasarBasah;
    k.basah += THREE.MathUtils.clamp(sasarBasah - k.basah, -dt / 20, dt / 8);
    // Lampu jalan dan kedai menyala seawal senja, sebelum tanah menjadi gelap.
    const lampu = dayPhase(minit).lampsOn || minit >= 1120 ? 1 : 0;
    k.lampu = lompat ? lampu : THREE.MathUtils.damp(k.lampu, lampu, 1.6, dt);
    if (k.lampu < 0.004) k.lampu = 0;

    const p = playerState.getPosition();
    const hujan = adaSalji() ? 0 : rainMode === "on" || (rainMode === "auto" && minit >= 960 && minit < 1020) ? 1 : 0;
    seragam.masa.value = k.masa;
    seragam.basah.value = k.basah;
    seragam.hujan.value = THREE.MathUtils.damp(seragam.hujan.value, hujan, 0.7, dt);
    seragam.lampu.value = k.lampu;
    seragam.minit.value = minit % 1440;
    seragam.angin.value = THREE.MathUtils.damp(seragam.angin.value, hujan ? 2.1 : 1, 0.6, dt);
    seragam.pemain.value.set(p.x, p.y, p.z);
    gust.value = hujan ? 2.7 : 1;
    dunia.cuaca.kemas(p, dt, settings.reducedMotion);
    dunia.contoh.kemas(p);
    dunia.haiwan.kemas(dt, k.siap);

    const suasana = suasanaPada(langit, k.mendung);
    dunia.cahaya.kemas(suasana, langit, camera, p, k.lampu, k.masa);
    dunia.cahaya.jauh.shadow.updateMatrices(dunia.cahaya.jauh);
    sunlightView.copy(dunia.cahaya.jauh.shadow.getFrustum());
    if (k.masa - k.tanda > 0.5) {
      k.tanda = k.masa;
      setWindowNight(lampu > 0, minit);
      markShadows(scene, true, k.dilihat);
      const { tanpaPantulan } = dunia.jalan;
      for (const nama of TIDAK_DIPANTUL) {
        if (tanpaPantulan.some((o) => o.name === nama)) continue;
        const o = scene.getObjectByName(nama);
        if (o) tanpaPantulan.push(o);
      }
    }
  });

  useFrame((_, delta) => {
    if (!dunia || !keadaan.siap) return;
    const { graphicsPreset, bloom, tepiLicin } = useGameStateStore.getState().settings;
    const dipilih = dunia.mutu.hadkan(JULAT[graphicsPreset]) || bloom !== keadaan.pendar;
    keadaan.pendar = bloom;
    if ((!dunia.pasca.mengabur && dunia.mutu.kemas(delta * 1000, performance.now())) || dipilih) pakaiMutu(dunia);
    if (dunia.mutu.perluRingan && !keadaan.diberitahu && !usePentas.getState().aktif) {
      keadaan.diberitahu = true;
      tandaLambat();
      useDeliveryStore
        .getState()
        .notify(
          bacaPilihanRupa()
            ? "Grafik realistik tersekat pada peranti ini. Pilih Automatik pada Rupa dunia dalam Tetapan."
            : "Grafik realistik terlalu berat untuk peranti ini. Rupa ringan dipakai pada lain kali.",
          Date.now(),
        );
    }
    if (!keadaan.stabil && keadaan.masa > MASA_STABIL) {
      keadaan.stabil = true;
      tamatCuba();
    }
    const aras = ARAS[dunia.mutu.aras];
    saizKanvas(gl);
    dunia.rumput.kemas(camera);
    for (const j of Object.values(dunia.jenis)) j.kemas(camera);
    // Setiap laluan lukisan akan mengira semula matriks 2,600 objek; sekali sebingkai sudah cukup.
    scene.updateMatrixWorld();
    scene.matrixWorldAutoUpdate = false;
    if (++keadaan.bingkai % aras.cerminSetiap === 0) dunia.jalan.kemas(gl, scene, camera);
    cerminSisi.semasa?.lukis(gl, scene as THREE.Scene);
    const kabur = !playerState.isOnFoot() && !useGameStateStore.getState().settings.reducedMotion;
    const laju = kabur ? THREE.MathUtils.smoothstep(Math.abs(playerState.getSpeed()), 10, 26) : 0;
    dunia.pasca.tepiLicin = TELEFON && tepiLicin === true;
    dunia.pasca.lukis(keadaan.masa, seragam.lampu.value, laju, Math.min(delta, 0.05));
    scene.matrixWorldAutoUpdate = true;
  }, 1);

  return null;
}
