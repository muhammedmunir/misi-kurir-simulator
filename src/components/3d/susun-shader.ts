import * as THREE from "three";

const HAD_MS = 12_000;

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
  if (gl.extensions.has("KHR_parallel_shader_compile")) return null;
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

/**
 * Ganti `compileAsync`: versi three melontar ralat di luar promise apabila satu bahan dibuang semasa menunggu,
 * lalu promise itu tidak pernah selesai dan tirai tidak dibuka. Senarai program dibaca semula setiap kali,
 * jadi program yang dibuang semasa menunggu tidak ditunggu lagi.
 */
export function susunShader(
  gl: THREE.WebGLRenderer,
  objek: THREE.Object3D,
  camera: THREE.Camera,
  scene: THREE.Scene | null,
  sasaran: THREE.WebGLRenderTarget | null,
): Promise<void> {
  const lama = gl.getRenderTarget();
  gl.setRenderTarget(sasaran);
  gl.compile(objek, camera, scene);
  if (gl.shadowMap.enabled) susunBayang(gl, objek, camera, scene ?? (objek as THREE.Scene));
  gl.setRenderTarget(lama);
  const tamat = performance.now() + HAD_MS;
  const pagarSiap = pasangPagar(gl);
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
