/**
 * Pembantu geometri stesen (Pelan 053): satu pembina untuk mesh pejal berwarna
 * bucu, kaca, dan papan tanda/lampu bertekstur atlas. Bahagian pejal
 * ditukar kepada bukan-indeks supaya kotak, silinder, tiub dan kotak
 * bersudut bulat boleh digabung menjadi satu geometri.
 */
import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  PlaneGeometry,
  SRGBColorSpace,
  TubeGeometry,
  Vector3,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** Segi empat di dalam atlas tanda (piksel, asalan kiri atas). */
export type AtlasRegion = { x: number; y: number; w: number; h: number };
export type Point3 = [number, number, number];

function painted(geometry: BufferGeometry, hex: string): BufferGeometry {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  if (flat !== geometry) geometry.dispose();
  const color = new Color(hex);
  const colors = new Float32Array(flat.getAttribute("position").count * 3);
  for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i);
  flat.setAttribute("color", new Float32BufferAttribute(colors, 3));
  return flat;
}

function merged(parts: BufferGeometry[]): BufferGeometry {
  const geometry = parts.length > 0 ? (mergeGeometries(parts) ?? new BufferGeometry()) : new BufferGeometry();
  for (const part of parts) part.dispose();
  return geometry;
}

/** Bina geometri stesen dalam tiga kumpulan bahan: pejal, kaca dan tanda/lampu. */
export class StationBuilder {
  private readonly solidParts: BufferGeometry[] = [];
  private readonly glassParts: BufferGeometry[] = [];
  private readonly glowParts: BufferGeometry[] = [];

  constructor(
    private readonly atlasWidth: number,
    private readonly atlasHeight: number,
  ) {}

  box(w: number, h: number, d: number, x: number, y: number, z: number, hex: string, rotY = 0, rotX = 0) {
    const geometry = new BoxGeometry(w, h, d);
    if (rotX) geometry.rotateX(rotX);
    if (rotY) geometry.rotateY(rotY);
    geometry.translate(x, y, z);
    this.solidParts.push(painted(geometry, hex));
  }

  rounded(w: number, h: number, d: number, radius: number, x: number, y: number, z: number, hex: string, rotY = 0) {
    const geometry = new RoundedBoxGeometry(w, h, d, 1, radius);
    if (rotY) geometry.rotateY(rotY);
    geometry.translate(x, y, z);
    this.solidParts.push(painted(geometry, hex));
  }

  cylinder(rTop: number, rBottom: number, h: number, x: number, y: number, z: number, hex: string, radial = 8) {
    const geometry = new CylinderGeometry(rTop, rBottom, h, radial, 1);
    geometry.translate(x, y, z);
    this.solidParts.push(painted(geometry, hex));
  }

  tube(points: readonly Point3[], radius: number, hex: string, radial = 6, tubular = 10) {
    const curve = new CatmullRomCurve3(points.map(([x, y, z]) => new Vector3(x, y, z)));
    const geometry = new TubeGeometry(curve, tubular, radius, radial, false);
    this.solidParts.push(painted(geometry, hex));
  }

  glassBox(w: number, h: number, d: number, x: number, y: number, z: number) {
    this.glassParts.push(new BoxGeometry(w, h, d).translate(x, y, z));
  }

  /** Satah bertekstur atlas: rotX/rotY (radian) diputar sebelum dialih ke (x, y, z). */
  glowPlane(w: number, h: number, x: number, y: number, z: number, region: AtlasRegion, rotX = 0, rotY = 0) {
    const geometry = new PlaneGeometry(w, h);
    const uv = geometry.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) {
      const u = uv.getX(i);
      const v = uv.getY(i);
      uv.setXY(
        i,
        (region.x + 0.5 + u * (region.w - 1)) / this.atlasWidth,
        1 - (region.y + 0.5 + (1 - v) * (region.h - 1)) / this.atlasHeight,
      );
    }
    if (rotX) geometry.rotateX(rotX);
    if (rotY) geometry.rotateY(rotY);
    geometry.translate(x, y, z);
    this.glowParts.push(geometry);
  }

  build(): { solid: BufferGeometry; glass: BufferGeometry; glow: BufferGeometry } {
    return {
      solid: merged(this.solidParts),
      glass: merged(this.glassParts),
      glow: merged(this.glowParts),
    };
  }
}

/** Cipta atlas tanda/lampu (kanvas 2D) sebagai tekstur sRGB. */
export function makeStationAtlas(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, width: number, height: number) => void,
): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (ctx) draw(ctx, width, height);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** Pudar lampu malam 0…1 mengikut `lampsOn`, kadar sama untuk semua stesen. */
export function stepLampFade(current: number, lampsOn: boolean, delta: number): number {
  const target = lampsOn ? 1 : 0;
  return current + Math.sign(target - current) * Math.min(delta, Math.abs(target - current));
}
