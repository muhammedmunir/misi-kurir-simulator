import { PORTAL } from "@/lib/portal";
import * as THREE from "three";
import { RUPA_BAHARU } from "./rupa";

const HAD_MS = 12_000;
/**
 * Dengan pagar, bacaan selepas had menyekat halaman sehingga GPU siap; telefon sejuk memerlukan 20 saat. Rupa ringan
 * terus melukis semasa memuat, jadi pagarnya boleh tertinggal di belakang bingkai: ia kekal pada had biasa.
 */
const HAD_PAGAR_MS = RUPA_BAHARU ? 45_000 : HAD_MS;

/** GPU menyusun shader di luar gilirannya sendiri, jadi kerja lain boleh dihantar serentak. */
export const susunSelari = (gl: THREE.WebGLRenderer) => gl.extensions.has("KHR_parallel_shader_compile");

const sisiBayang = {
  [THREE.FrontSide]: THREE.BackSide,
  [THREE.BackSide]: THREE.FrontSide,
  [THREE.DoubleSide]: THREE.DoubleSide,
} as const;

const bahanKedalaman = new Map<string, THREE.MeshDepthMaterial>();

/** Bahan bayang yang akan dipilih oleh `WebGLShadowMap` bagi `b`; parameter yang sama memberi program yang sama. */
function kedalaman(b: THREE.Material, khas: THREE.Material | undefined): THREE.Material {
  const { map = null, alphaMap = null } = b as THREE.MeshStandardMaterial;
  const side = b.shadowSide ?? sisiBayang[b.side];
  if (khas) return Object.assign(khas, { side, map, alphaMap, alphaTest: b.alphaTest });
  const potong = b.alphaTest > 0;
  const kunci = [side, potong, map?.channel, alphaMap?.channel].join();
  let d = bahanKedalaman.get(kunci);
  if (!d) {
    d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side, map, alphaMap });
    d.alphaTest = b.alphaTest;
    bahanKedalaman.set(kunci, d);
  }
  return d;
}

/** `compile` three meninggalkan bahan bayang, jadi model baharu menyekat bingkai apabila bayangnya mula dilukis. */
function susunBayang(gl: THREE.WebGLRenderer, objek: THREE.Object3D, camera: THREE.Camera, scene: THREE.Scene) {
  const asal = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  objek.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.castShadow || !m.material) return;
    asal.set(m, m.material);
    const tukar = (b: THREE.Material) => kedalaman(b, m.customDepthMaterial);
    m.material = Array.isArray(m.material) ? m.material.map(tukar) : tukar(m.material);
  });
  const { fog } = scene;
  scene.fog = null;
  const senarai = new THREE.Object3D();
  senarai.traverse = (f) => {
    for (const m of asal.keys()) f(m);
  };
  try {
    gl.compile(senarai, camera, scene);
  } finally {
    scene.fog = fog;
    for (const [m, b] of asal) m.material = b;
  }
}

interface Program {
  isReady(): boolean;
  getUniforms(): unknown;
  getAttributes(): unknown;
}
const dibaca = new WeakSet<Program>();
const belumDibaca = (gl: THREE.WebGLRenderer) =>
  ((gl.info.programs ?? []) as unknown as Program[]).filter((p) => !dibaca.has(p));

const pagarAkhir = new WeakMap<THREE.WebGLRenderer, WebGLSync>();

/**
 * Tanpa `KHR_parallel_shader_compile` (Chrome pada Adreno), `isReady` sentiasa benar dan bacaan pertama membekukan
 * halaman sehingga GPU habis menyusun. Pagar GPU di belakang program itu boleh ditanya tanpa menyekat.
 * Semua panggilan menunggu pagar terakhir, kerana satu bacaan menunggu seluruh giliran, bukan programnya sahaja.
 */
function pasangPagar(gl: THREE.WebGLRenderer): (() => boolean) | null {
  if (susunSelari(gl)) return null;
  const g = gl.getContext() as WebGL2RenderingContext;
  const baharu = g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (!baharu) return null;
  g.flush();
  pagarAkhir.set(gl, baharu);
  return () => {
    const akhir = pagarAkhir.get(gl);
    return !akhir || g.getSyncParameter(akhir, g.SYNC_STATUS) === g.SIGNALED;
  };
}

function susun(gl: THREE.WebGLRenderer, objek: THREE.Object3D, camera: THREE.Camera, scene: THREE.Scene | null) {
  gl.compile(objek, camera, scene);
  if (gl.shadowMap.enabled) susunBayang(gl, objek, camera, scene ?? (objek as THREE.Scene));
}

const sudahSusun = new WeakMap<THREE.Material, Set<string>>();
/** Satu mesh bagi setiap bahan dan jenis geometri yang belum disusun; mesh lain memakai program yang sama. */
function wakilBaharu(objek: THREE.Object3D): THREE.Mesh[] {
  const wakil: THREE.Mesh[] = [];
  objek.traverse((o) => {
    const m = o as THREE.InstancedMesh & THREE.SkinnedMesh;
    if (!m.material) return;
    const { morphAttributes, attributes } = m.geometry;
    const jenis = [
      m.type,
      !!m.instanceColor,
      !!attributes.color,
      !!attributes.tangent,
      morphAttributes.position?.length,
      m.castShadow,
      m.receiveShadow,
    ].join();
    let baharu = false;
    for (const b of Array.isArray(m.material) ? m.material : [m.material]) {
      const ada = sudahSusun.get(b) ?? new Set();
      sudahSusun.set(b, ada);
      if (ada.has(jenis)) continue;
      ada.add(jenis);
      baharu = true;
    }
    if (baharu) wakil.push(m);
  });
  return wakil;
}

/** Halaman mendapat satu bingkai; tab yang tersembunyi tidak melukis, jadi pemasa mengambil alih. */
const satuBingkai = () =>
  new Promise<void>((r) => {
    const id = window.setTimeout(r, 50);
    requestAnimationFrame(() => {
      window.clearTimeout(id);
      r();
    });
  });

let giliran: Promise<unknown> = Promise.resolve();
/**
 * Chrome di Adreno melukis halaman dalam giliran GPU yang sama dengan penyusunan shader. Menu portal sudah boleh
 * ditekan pada masa ini, jadi program dihantar satu demi satu dan halaman dilukis di antaranya.
 */
async function susunBerperingkat(
  gl: THREE.WebGLRenderer,
  objek: THREE.Object3D,
  camera: THREE.Camera,
  scene: THREE.Scene | null,
  sasaran: THREE.WebGLRenderTarget | null,
) {
  const dunia = scene ?? (objek as THREE.Scene);
  const cahaya: THREE.Object3D[] = [];
  dunia.traverseVisible((o) => {
    if ((o as THREE.Light).isLight) cahaya.push(o);
  });
  // `compile` mencari lampu di seluruh dunia setiap kali; senarai ini menjadikannya murah bagi satu mesh.
  const ringkas = Object.create(dunia, {
    traverseVisible: { value: (f: (o: THREE.Object3D) => void) => cahaya.forEach(f) },
  }) as THREE.Scene;
  for (const m of wakilBaharu(objek)) {
    if (gl.getContext().isContextLost()) return;
    const satu = new THREE.Object3D();
    satu.traverse = (f) => f(m);
    const lama = gl.getRenderTarget();
    const bilangan = gl.info.programs?.length;
    gl.setRenderTarget(sasaran);
    susun(gl, satu, camera, ringkas);
    gl.setRenderTarget(lama);
    if (gl.info.programs?.length === bilangan) continue;
    const siap = pasangPagar(gl);
    const tamat = performance.now() + HAD_MS;
    do await satuBingkai();
    while (siap && !siap() && performance.now() < tamat && !gl.getContext().isContextLost());
  }
}

/**
 * Ganti `compileAsync`: versi three melontar ralat di luar promise apabila satu bahan dibuang semasa menunggu,
 * lalu promise itu tidak pernah selesai dan tirai tidak dibuka. Senarai program dibaca semula setiap kali,
 * jadi program yang dibuang semasa menunggu tidak ditunggu lagi.
 */
export function susunShader(...butir: Parameters<typeof susunSekali>): Promise<void> {
  if (!PORTAL || !RUPA_BAHARU || susunSelari(butir[0])) return susunSekali(...butir);
  const kerja = giliran.then(() => susunBerperingkat(...butir));
  giliran = kerja.catch(() => {});
  return kerja.then(() => susunSekali(...butir));
}

function susunSekali(
  gl: THREE.WebGLRenderer,
  objek: THREE.Object3D,
  camera: THREE.Camera,
  scene: THREE.Scene | null,
  sasaran: THREE.WebGLRenderTarget | null,
): Promise<void> {
  if (gl.getContext().isContextLost()) return Promise.resolve();
  const lama = gl.getRenderTarget();
  gl.setRenderTarget(sasaran);
  susun(gl, objek, camera, scene);
  gl.setRenderTarget(lama);
  const pagarSiap = pasangPagar(gl);
  const tamat = performance.now() + (pagarSiap ? HAD_PAGAR_MS : HAD_MS);
  return new Promise((selesai) => {
    const semak = () => {
      // Skrin sudah ditinggalkan: kanvas dibuang bersama konteksnya, jadi tiada program untuk dibaca.
      if (gl.getContext().isContextLost()) return selesai();
      const baru = belumDibaca(gl);
      const siap = pagarSiap ? pagarSiap() : baru.every((p) => p.isReady());
      if (!siap && performance.now() < tamat) {
        setTimeout(semak, 10);
        return;
      }
      // Bacaan pertama menunggu GPU menghabiskan gilirannya, jadi semua program dibaca sekali harung.
      for (const p of baru) {
        p.getUniforms();
        p.getAttributes();
        dibaca.add(p);
      }
      selesai();
    };
    semak();
  });
}
