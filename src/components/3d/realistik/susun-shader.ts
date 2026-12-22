import type * as THREE from "three";

interface Sifat {
  currentProgram?: { isReady(): boolean };
}

const HAD_MS = 12_000;

/**
 * Ganti `compileAsync`: versi three melontar ralat di luar promise apabila satu bahan dibuang semasa menunggu,
 * lalu promise itu tidak pernah selesai dan tirai tidak dibuka. Di sini bahan yang dibuang dikira selesai.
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
  // Jenis three menyatakan `compile` memulangkan Set bahan yang disusun.
  const bahan = gl.compile(objek, camera, scene) as unknown as Set<THREE.Material>;
  gl.setRenderTarget(lama);
  const tamat = performance.now() + HAD_MS;
  return new Promise((selesai) => {
    const semak = () => {
      for (const b of bahan) {
        const program = (gl.properties.get(b) as Sifat).currentProgram;
        if (!program || program.isReady()) bahan.delete(b);
      }
      if (bahan.size === 0 || performance.now() > tamat) selesai();
      else setTimeout(semak, 10);
    };
    semak();
  });
}
