import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { dalamGudang } from "@/warehouse/dalam-gudang";
import { mixAtmosphere } from "@/world/atmosphere-mix";
import { dayPhase, isRaining } from "@/world/daytime";
import { useFrame, useThree } from "@react-three/fiber";
import { lazy, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { NightBloom } from "./NightBloom";
import { playerState } from "./PlayerController";
import { arasAsas } from "./aras-asas";
import { pasangAwan } from "./awan";
import { sudahTiba } from "./jam-maju";
import { setWindowNight } from "./merged-model";
import { RUPA_BAHARU } from "./rupa";
import { Segera } from "./segera";
import { markShadows } from "./shadow-marks";
import { gust } from "./streetscape";
import { setSurface } from "./surface-lift";

/** Warna ufuk: latar, kabus dan bahagian bawah langit mesti sama supaya tiada jahitan. */
export const HORIZON = "#cfe0ee";
const SKY_RADIUS = 380;
const SUN_COLOR = "#fff1d8";
/** Arah matahari (dari sasaran ke matahari): petang tropika, condong dari barat daya. */
export const SUN_OFFSET = new THREE.Vector3(-45, 75, -30);
/** Separuh lebar kotak bayang-bayang di sekeliling pemain (m). */
const SHADOW_HALF = 32;
/** Tambahan cahaya persekitaran di bawah bumbung gudang. */
const CAHAYA_GUDANG = 0.9;
/** Tambahan semasa serah terima di serambi yang dilindungi bayang bangunan. */
const CAHAYA_SERAMBI = 1.1;
export const sunlightView = new THREE.Frustum();
const lateral = new THREE.Vector3(SUN_OFFSET.z, 0, -SUN_OFFSET.x).normalize();
const vertical = new THREE.Vector3().crossVectors(SUN_OFFSET, lateral).normalize();

/**
 * Bayang-bayang aktif? "Rendah": tidak. "Sederhana": hanya pada penunjuk halus
 * (desktop), kerana telefon bajet rendah (Redmi 9) tidak mampu pas bayang-bayang.
 * "Tinggi": sentiasa.
 */
export function shadowsEnabled(preset: "low" | "medium" | "high", coarsePointer: boolean): boolean {
  if (preset === "low") return false;
  if (preset === "high") return true;
  return !coarsePointer;
}

function isCoarse(): boolean {
  return typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches === true;
}

function makeSkyGeometry() {
  const geometry = new THREE.SphereGeometry(SKY_RADIUS, 32, 16);
  const position = geometry.getAttribute("position");
  geometry.setAttribute(
    "color",
    new THREE.BufferAttribute(new Float32Array(position.count * 3), 3).setUsage(THREE.DynamicDrawUsage),
  );
  return geometry;
}

function tintSky(geometry: THREE.BufferGeometry, horizon: THREE.Color, zenith: THREE.Color) {
  const position = geometry.getAttribute("position");
  const colors = geometry.getAttribute("color");
  const color = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const height = Math.max(0, position.getY(i) / SKY_RADIUS);
    color.copy(horizon).lerp(zenith, height ** 0.6);
    colors.setXYZ(i, color.r, color.g, color.b);
  }
  colors.needsUpdate = true;
}

// Modul rupa baharu dan asetnya hanya dimuat apabila dipilih.
const DuniaRealistik = lazy(() => import("./realistik/DuniaRealistik").then((m) => m.muatDunia()));

/**
 * Tanpa ini R3F melukis bandar sebelum cahaya realistik tiba, dan setiap bahan menyusun shader yang terus terbuang.
 * Keutamaan 1 mengambil alih lukisan; `DuniaRealistik` melukis selepas ia siap.
 */
function TahanLukisan() {
  useFrame(() => {}, 1);
  return null;
}

export function Atmosphere() {
  if (!RUPA_BAHARU) return <AtmosphereAsas />;
  // Di luar `Segera`: sempadan yang masih menunggu modul tidak menjalankan kesan anak-anaknya.
  return (
    <>
      <TahanLukisan />
      <Segera>
        <DuniaRealistik />
      </Segera>
    </>
  );
}

/**
 * Pencahayaan siang dan malam: langit, kabus, lampu hemisfera dan matahari yang
 * mengikut pemain (bayang-bayang tajam hanya di sekeliling pemain).
 */
function AtmosphereAsas() {
  const preset = useGameStateStore((s) => s.settings.graphicsPreset);
  const bloom = useGameStateStore((s) => s.settings.bloom !== false && dayPhase(s.worldMinutes).lampsOn);
  const shadows = shadowsEnabled(preset, isCoarse());
  const { gl, scene, size } = useThree();
  // Kekalkan 16 texel/m pada pratetap sederhana. Paparan rendah cukup
  // dengan peta 512 px di sekitar pemain dan tidak meraster lot jauh dua kali.
  const compact = preset === "medium" && shadows && size.height <= 512;
  const shadowHalf = compact ? SHADOW_HALF / 2 : SHADOW_HALF;
  const shadowSize = preset === "high" ? 2048 : compact ? 512 : 1024;
  const sun = useRef<THREE.DirectionalLight>(null);
  const hemisphere = useRef<THREE.HemisphereLight>(null);
  const langit = useRef(1);
  const serambi = useRef({ siang: 1, kini: 0 });
  const skyGeometry = useMemo(makeSkyGeometry, []);
  const skyMaterial = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        side: THREE.BackSide,
        fog: false,
        depthWrite: false,
        toneMapped: false,
      }),
    [],
  );
  const awan = useRef<ReturnType<typeof pasangAwan>>(null);
  const lastTint = useRef(Number.NEGATIVE_INFINITY);
  const marked = useRef(new WeakSet<THREE.Object3D>());

  useEffect(() => () => skyGeometry.dispose(), [skyGeometry]);
  useLayoutEffect(() => {
    const a = pasangAwan(skyMaterial);
    awan.current = a;
    return () => {
      a.buang();
      skyMaterial.dispose();
    };
  }, [skyMaterial]);

  useEffect(() => {
    setSurface(arasAsas);
    return () => setSurface(null);
  }, []);

  useEffect(() => {
    scene.fog = new THREE.Fog(HORIZON, 90, 320);
    scene.background = new THREE.Color(HORIZON);
    return () => {
      scene.fog = null;
      scene.background = null;
    };
  }, [scene]);

  useEffect(() => {
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.shadowMap.enabled = shadows;
    gl.shadowMap.type = THREE.PCFSoftShadowMap;
    marked.current = new WeakSet();
    scene.traverse((o) => {
      const mat = (o as THREE.Mesh).material as THREE.Material | undefined;
      if (mat) mat.needsUpdate = true;
    });
  }, [gl, scene, shadows]);

  useFrame(({ clock }, delta) => {
    const light = sun.current;
    if (!light) return;
    const p = playerState.getPosition();
    // Jajarkan pusat ortografik pada grid texel dalam ruang cahaya.
    const target = light.target.position.set(p.x, 0, p.z);
    const step = (shadowHalf * 2) / light.shadow.mapSize.width;
    const u = target.dot(lateral);
    const v = target.dot(vertical);
    target.addScaledVector(lateral, Math.round(u / step) * step - u);
    target.addScaledVector(vertical, Math.round(v / step) * step - v);
    light.position.copy(target).add(SUN_OFFSET);
    light.target.updateMatrixWorld();
    if (shadows) {
      light.updateMatrixWorld();
      light.shadow.updateMatrices(light);
      sunlightView.copy(light.shadow.getFrustum());
    }

    // Bumbung menghalang matahari: mata menyesuaikan diri sebaik kurier melangkah masuk ke gudang.
    // Setiap serambi terlindung daripada matahari, jadi pelanggan dan wangnya turut diterangkan semasa serah terima.
    const s = serambi.current;
    const serah = shadows && useDeliveryStore.getState().session.handover ? s.siang : 0;
    s.kini = THREE.MathUtils.damp(s.kini, serah, 5, Math.min(delta, 0.1));
    if (hemisphere.current)
      hemisphere.current.intensity = langit.current + dalamGudang(p.x, p.z) * CAHAYA_GUDANG + s.kini * CAHAYA_SERAMBI;

    if (!sudahTiba(clock.elapsedTime, lastTint.current, 0.5)) return;
    lastTint.current = clock.elapsedTime;
    // Model yang siap dimuat kemudian turut membuang bayang.
    markShadows(scene, shadows, marked.current);
    const { worldMinutes, settings } = useGameStateStore.getState();
    const phase = mixAtmosphere(worldMinutes, isRaining(settings.rainMode, worldMinutes));
    gl.toneMappingExposure = 1.39 - 0.28 * phase.sun;
    gust.value = isRaining(settings.rainMode, worldMinutes) ? 2.7 : 1;
    setWindowNight(phase.lampsOn, worldMinutes);
    const horizon = new THREE.Color(phase.horizon);
    const zenith = new THREE.Color(phase.sky);
    tintSky(skyGeometry, horizon, zenith);
    awan.current?.kemas(horizon, phase.sun, isRaining(settings.rainMode, worldMinutes));
    if (scene.background instanceof THREE.Color) scene.background.copy(horizon);
    if (scene.fog instanceof THREE.Fog) {
      scene.fog.color.copy(horizon);
      scene.fog.near = compact ? Math.min(phase.fogNear, 56) : phase.fogNear;
      scene.fog.far = compact ? Math.min(phase.fogFar, 120) : phase.fogFar;
    }
    light.color.set(phase.sunColor);
    light.intensity = phase.sunIntensity;
    light.castShadow = shadows && phase.sun > 0;
    s.siang = phase.sun;
    if (hemisphere.current) {
      hemisphere.current.color.set(phase.hemisphereColor);
      langit.current = phase.hemisphereIntensity;
    }
  });

  return (
    <>
      {bloom && !isCoarse() && preset !== "low" && <NightBloom />}
      <mesh geometry={skyGeometry} material={skyMaterial} userData={{ noShadow: true }} renderOrder={-1} />
      <hemisphereLight ref={hemisphere} color="#d7e9ff" groundColor="#93826b" />
      <directionalLight
        key={shadowSize}
        ref={sun}
        color={SUN_COLOR}
        intensity={2.4}
        castShadow={shadows}
        shadow-mapSize-width={shadowSize}
        shadow-mapSize-height={shadowSize}
        shadow-camera-left={-shadowHalf}
        shadow-camera-right={shadowHalf}
        shadow-camera-top={shadowHalf}
        shadow-camera-bottom={-shadowHalf}
        shadow-camera-near={10}
        shadow-camera-far={200}
        // Julat kamera bayang 190 m: 0.0001 = 2 cm. Lebih daripada itu bayang terpisah dari kasut dan tayar.
        shadow-bias={-0.0001}
        shadow-normalBias={0.05}
      />
    </>
  );
}
