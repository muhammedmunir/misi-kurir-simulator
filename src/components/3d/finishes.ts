import {
  type BufferGeometry,
  Color,
  DataTexture,
  Float32BufferAttribute,
  LinearFilter,
  LinearMipmapLinearFilter,
  type MeshStandardMaterial,
  RepeatWrapping,
} from "three";
import { RUPA_BAHARU } from "./rupa";

/** Lepaan rawak berulang; corak sinus lama menjadi belang di bawah cahaya realistik. */
function roughcast(size: number) {
  const at = (x: number, y: number, cells: number) => {
    const n = Math.sin((x % cells) * 127.1 + (y % cells) * 311.7 + cells) * 43758.5453;
    return n - Math.floor(n);
  };
  return (px: number, py: number) => {
    let total = 0;
    for (const [cells, weight] of [
      [8, 0.7],
      [16, 0.55],
      [32, 0.35],
    ]) {
      const [x, y] = [(((px + size) % size) / size) * cells, (((py + size) % size) / size) * cells];
      const [i, j] = [Math.floor(x), Math.floor(y)];
      const [u, v] = [x - i, y - j].map((t) => t * t * (3 - 2 * t));
      const row = (k: number) => at(i, k, cells) * (1 - u) + at(i + 1, k, cells) * u;
      total += weight * (row(j) * (1 - v) + row(j + 1) * v);
    }
    return total;
  };
}

// Peta normal berulang daripada kecerunan medan tinggi berkala.
function plasterMap() {
  const size = 64;
  const bytes = new Uint8Array(size * size * 4);
  const height = RUPA_BAHARU
    ? roughcast(size)
    : (x: number, y: number) =>
        Math.sin((x * Math.PI) / 4 + (y * Math.PI) / 2) + 0.6 * Math.cos((y * Math.PI) / 8 - (x * Math.PI * 5) / 8);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = (height(x - 1, y) - height(x + 1, y)) * 0.085;
      const v = (height(x, y - 1) - height(x, y + 1)) * 0.085;
      const scale = 127 / Math.hypot(u, v, 1);
      bytes.set([128 + scale * u, 128 + scale * v, 128 + scale, 255], 4 * (y * size + x));
    }
  const texture = new DataTexture(bytes, size, size);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}
export const grainNormals = plasterMap();

export function bakeShade(g: BufferGeometry, vehicle = false) {
  const { color, normal, position } = g.attributes;
  const coating = vehicle ? new Float32Array(position.count * 2) : null;
  const c = new Color();
  for (let i = 0; i < position.count; i++) {
    c.fromBufferAttribute(color, i);
    if (coating) {
      const hex = c.getHex();
      const metal = hex === 0xc4cdd1;
      const rubber = hex === 0x242629 || hex === 0x30363d;
      const glass = hex === 0x41617a;
      coating[2 * i] = metal ? 0.34 : rubber ? 0.9 : glass ? 0.14 : 0.4;
      coating[2 * i + 1] = metal ? 0.79 : rubber || glass ? 0 : 0.08;
    }
    const height = Math.max(0, position.getY(i));
    const under = Math.max(0, -normal.getY(i));
    const contact = Math.exp(-height * (vehicle ? 3.8 : 1.12));
    const ao = (1 - 0.27 * under) * (1 - 0.29 * contact);
    c.multiplyScalar(ao);
    color.setXYZ(i, c.r, c.g, c.b);
  }
  if (coating) g.setAttribute("coating", new Float32BufferAttribute(coating, 2));
  return g;
}
export function vehicleFinish(s: Parameters<MeshStandardMaterial["onBeforeCompile"]>[0]) {
  s.vertexShader = `attribute vec2 coating; varying vec2 finish;
 ${s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nfinish=coating;")}`;
  s.fragmentShader = `varying vec2 finish;
 ${s.fragmentShader.replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor=finish.x;").replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor=finish.y;")}`;
}
