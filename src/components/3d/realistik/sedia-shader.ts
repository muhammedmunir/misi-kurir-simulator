/** Shader dan tekstur model yang masuk selepas tirai dibuka disediakan di latar, supaya permainan tidak tersentak. */
import { useThree } from "@react-three/fiber";
import { useLayoutEffect } from "react";
import * as THREE from "three";
import { susunShader } from "./susun-shader";

/** Sasaran lukisan pasca-proses; ditetapkan oleh `DuniaRealistik` selepas tirai dibuka. */
export const sasaranLukis: { current: THREE.WebGLRenderTarget | null } = { current: null };

const bingkai = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

/** `varian` menukar keadaan bahan (contohnya lut sinar) yang memerlukan shader tersendiri. */
async function sediakan(
  gl: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  objek: THREE.Object3D,
  varian: readonly (() => void)[],
) {
  for (const ubah of varian.length ? varian : [() => {}]) {
    ubah();
    await susunShader(gl, objek, camera, scene, sasaranLukis.current);
  }
  for (const t of teksturDalam(objek)) {
    gl.initTexture(t);
    await bingkai();
  }
}

function teksturDalam(objek: THREE.Object3D): Set<THREE.Texture> {
  const tekstur = new Set<THREE.Texture>();
  objek.traverse((o) => {
    const b = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
    for (const m of b ? [b].flat() : [])
      for (const t of Object.values(m)) if (t instanceof THREE.Texture && !t.isRenderTargetTexture) tekstur.add(t);
  });
  return tekstur;
}

/** Hantar tekstur yang sudah dimuat turun ke GPU sedikit demi sedikit. */
export async function hantarTekstur(gl: THREE.WebGLRenderer, objek: THREE.Object3D): Promise<void> {
  let mula = performance.now();
  for (const t of teksturDalam(objek)) {
    if (!t.image) continue;
    gl.initTexture(t);
    if (performance.now() - mula > 30) {
      await new Promise((r) => setTimeout(r, 0));
      mula = performance.now();
    }
  }
}

/** Sorokkan `objek` sehingga shadernya siap. Semasa tirai masih ditutup, penyusunan tirai sudah meliputinya. */
export function useSediaShader(
  objek: THREE.Object3D,
  { varian = [], tambahan }: { varian?: readonly (() => void)[]; tambahan?: () => THREE.Object3D } = {},
) {
  const { gl, scene } = useThree();
  const camera = useThree((s) => s.camera);
  // biome-ignore lint/correctness/useExhaustiveDependencies: hanya model baharu memerlukan penyediaan baharu.
  useLayoutEffect(() => {
    if (!sasaranLukis.current) return;
    let hidup = true;
    objek.visible = false;
    const siap = () => {
      if (hidup) objek.visible = true;
    };
    const semua = [sediakan(gl, scene as THREE.Scene, camera, objek, varian)];
    if (tambahan) semua.push(sediakan(gl, scene as THREE.Scene, camera, tambahan(), []));
    Promise.all(semua).then(siap, siap);
    return () => {
      hidup = false;
      objek.visible = true;
    };
  }, [objek]);
}
