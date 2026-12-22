import { DataTexture, LinearFilter, LinearMipmapLinearFilter } from "three";

function garmentMaps() {
  const size = 256;
  const normal = new Uint8Array(size * size * 4);
  const rough = new Uint8Array(normal.length);
  // Shallow diagonal folds radiate from the waist. Stitching follows the hem,
  // placket and the outside of the trouser legs in the rest-pose UV atlas.
  function height(x: number, y: number) {
    const u = Math.abs(x - 96);
    const a = y - 142;
    const seam = Math.min(Math.abs(a), Math.abs(y - 166), y > 150 ? u : Math.abs(u - 37));
    const stitch = Math.exp(-seam * seam * 0.8) * (0.56 + 0.24 * Math.cos((x + y) * 1.6));
    const fold = Math.sin(a * 0.68 + u * 0.32 + Math.sin(x * 0.17)) * Math.exp((-a * a) / 230);
    return stitch + 0.48 * fold + 0.1 * Math.sin(y * 0.46 + Math.sin(x * 0.21) * 2) + 0.026 * Math.cos(2 * x - y);
  }
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = 4 * (y * size + x);
      const cloth = x < 194;
      const dx = cloth ? height(x - 1, y) - height(x + 1, y) : 0;
      const dy = cloth ? height(x, y - 1) - height(x, y + 1) : 0;
      const scale = 127 / Math.hypot(dx, dy, 2);
      normal.set([128 + dx * scale, 128 + dy * scale, 128 + 2 * scale, 255], i);
      rough.set([0, cloth ? 226 : x < 230 ? 151 : 191, 0, 255], i);
    }
  function texture(data: Uint8Array) {
    const map = new DataTexture(data, size, size);
    map.minFilter = LinearMipmapLinearFilter;
    map.magFilter = LinearFilter;
    map.generateMipmaps = true;
    map.needsUpdate = true;
    return map;
  }
  return { normal: texture(normal), roughness: texture(rough) };
}

let shared: ReturnType<typeof garmentMaps> | undefined;

export function clothMaps() {
  shared ??= garmentMaps();
  return shared;
}
