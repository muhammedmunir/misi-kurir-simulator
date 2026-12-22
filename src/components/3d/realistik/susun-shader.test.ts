import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { susunShader } from "./susun-shader";

function gl(bahan: THREE.Material[], sifat: Map<THREE.Material, { currentProgram?: { isReady(): boolean } }>) {
  return {
    getRenderTarget: () => null,
    setRenderTarget: () => {},
    compile: () => new Set(bahan),
    properties: { get: (b: THREE.Material) => sifat.get(b) ?? {} },
  } as unknown as THREE.WebGLRenderer;
}

describe("susunShader", () => {
  it("selesai walaupun satu bahan dibuang semasa menunggu", async () => {
    const [a, b] = [new THREE.Material(), new THREE.Material()];
    let siap = false;
    const sifat = new Map([
      [a, { currentProgram: { isReady: () => siap } }],
      [b, { currentProgram: { isReady: () => false } }],
    ]);
    const janji = susunShader(gl([a, b], sifat), new THREE.Object3D(), new THREE.Camera(), null, null);
    sifat.delete(b);
    setTimeout(() => {
      siap = true;
    }, 30);
    await expect(janji).resolves.toBeUndefined();
    expect(siap).toBe(true);
  });
});
