import type { CharacterLook } from "@/store/character-look";
import * as THREE from "three";

type variant = { material: THREE.Material | THREE.Material[]; geometry: THREE.BufferGeometry };
type Pixels = ImageData;
const pixels = new WeakMap<THREE.Texture, Pixels>();
const masks = new WeakMap<THREE.Texture, THREE.Texture>();
const padded = new WeakMap<THREE.MeshStandardMaterial, THREE.Material>();
const flat = new WeakMap<THREE.Mesh, variant>();

function texturePixels(map: THREE.Texture): Pixels {
  const cached = pixels.get(map);
  if (cached) return cached;
  const image = map.image as CanvasImageSource & { width: number; height: number };
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Kanvas 2D untuk rupa watak tidak tersedia");
  ctx.drawImage(image, 0, 0);
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  pixels.set(map, data);
  return data;
}

function alphaMask(map: THREE.Texture, data: Pixels): THREE.Texture {
  const cached = masks.get(map);
  if (cached) return cached;
  const canvas = document.createElement("canvas");
  canvas.width = data.width;
  canvas.height = data.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Kanvas 2D untuk potongan alfa tidak tersedia");
  const mask = ctx.createImageData(data.width, data.height);
  for (let i = 0; i < data.data.length; i += 4) {
    mask.data[i] = mask.data[i + 1] = mask.data[i + 2] = data.data[i + 3];
    mask.data[i + 3] = 255;
  }
  ctx.putImageData(mask, 0, 0);
  const texture = new THREE.CanvasTexture(canvas).copy(map);
  texture.source = new THREE.Source(canvas);
  texture.colorSpace = THREE.NoColorSpace;
  texture.needsUpdate = true;
  masks.set(map, texture);
  return texture;
}

function matchWorld(source: THREE.Material): THREE.Material {
  if (!(source instanceof THREE.MeshStandardMaterial)) return source;
  const cached = padded.get(source);
  if (cached) return cached;
  const material = source.clone();
  material.roughness = 1;
  material.metalness = 0;
  material.envMapIntensity = 0.2;
  material.normalMap = null;
  material.roughnessMap = null;
  material.metalnessMap = null;
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      `#include <map_fragment>
       #ifdef USE_MAP
         float luma = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
         diffuseColor.rgb = mix(vec3(luma), diffuseColor.rgb, 0.83) * 0.9 + 0.026;
       #endif`,
    );
  };
  padded.set(source, material);
  return material;
}

function flatten(source: THREE.Mesh): variant {
  const cached = flat.get(source);
  if (cached) return cached;
  const { geometry, material: base } = source;
  const uv = geometry.getAttribute("uv");
  if (!(base instanceof THREE.MeshStandardMaterial) || !base.map || !uv) return { material: base, geometry };
  const map = base.map;
  const image = texturePixels(map);
  const positions = geometry.getAttribute("position");
  const index = geometry.index;
  const used = new Set<number>();
  for (let i = 0; i < (index?.count ?? uv.count); i++) used.add(index ? index.getX(i) : i);
  // Atlas Ch06 bercampur: bahagian atas berkongsi atlas antara baju, kulit dan rambut.
  // Seluar ialah primitif berasingan walaupun menggunakan bahan yang sama.
  const mixed = base.name === "Ch06_body" && [...used].some((i) => positions.getY(i) > 100);
  const sums = [0, 1, 2].map(() => ({ color: new THREE.Color(0, 0, 0), count: 0 }));
  const slots = new Uint8Array(uv.count);
  const coord = new THREE.Vector2();
  const sample = new THREE.Color();
  map.updateMatrix();
  for (const i of used) {
    map.transformUv(coord.set(uv.getX(i), uv.getY(i)));
    const x = THREE.MathUtils.clamp(Math.floor(coord.x * image.width), 0, image.width - 1);
    const y = THREE.MathUtils.clamp(Math.floor(coord.y * image.height), 0, image.height - 1);
    const p = 4 * (y * image.width + x);
    const [r, g, b, a] = image.data.subarray(p, p + 4);
    const skin = r > 1.25 * g && r > 1.35 * b && r > 65;
    const slot = mixed && skin ? 1 : mixed && positions.getY(i) > 164 ? 2 : 0;
    slots[i] = slot;
    if (a / 255 <= base.alphaTest) continue;
    const sum = sums[slot];
    sum.color.add(sample.setRGB(r / 255, g / 255, b / 255, map.colorSpace));
    sum.count++;
  }
  for (const sum of sums) {
    if (sum.count) sum.color.multiplyScalar(1 / sum.count);
    else sum.color.copy(base.color);
  }
  const material = new THREE.MeshLambertMaterial({
    color: mixed ? base.color : sums[0].color.multiply(base.color),
    vertexColors: mixed,
    side: base.side,
    opacity: base.opacity,
    transparent: base.transparent,
    depthWrite: base.depthWrite,
    alphaTest: base.alphaTest,
    alphaMap: base.alphaTest > 0 ? alphaMask(map, image) : null,
  });
  let coloredGeometry = geometry;
  if (mixed) {
    coloredGeometry = geometry.clone();
    const colors = new Float32Array(uv.count * 3);
    for (const i of used) sums[slots[i]].color.toArray(colors, 3 * i);
    coloredGeometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  }
  const result = { material, geometry: coloredGeometry };
  flat.set(source, result);
  return result;
}

export function applyCharacterLook(instance: THREE.Object3D, original: THREE.Object3D, look: CharacterLook): void {
  if (instance instanceof THREE.Mesh && original instanceof THREE.Mesh) {
    const { geometry, material } = original;
    const result = look === "rata" ? flatten(original) : { material, geometry };
    instance.geometry = result.geometry;
    instance.material =
      look === "padan" ? (Array.isArray(material) ? material.map(matchWorld) : matchWorld(material)) : result.material;
  }
  instance.children.forEach((child, index) => applyCharacterLook(child, original.children[index], look));
}
