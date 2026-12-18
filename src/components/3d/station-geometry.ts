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
import type { Aabb, P3 } from "./camera-collision";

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

/**
 * Bina geometri stesen dalam lima kumpulan bahan: pejal, kaca, lampu/lantai
 * bercahaya (pudar malam), papan tanda (emissive siang minimum) dan pejal kedai
 * (boleh dipudar berasingan). Kaca kedai kekal dalam kumpulan kaca.
 */
export class StationBuilder {
  private readonly solidParts: BufferGeometry[] = [];
  private readonly glassParts: BufferGeometry[] = [];
  private readonly glowParts: BufferGeometry[] = [];
  private readonly signParts: BufferGeometry[] = [];
  private readonly shopParts: BufferGeometry[] = [];
  private group: BufferGeometry[] | null = null;

  constructor(
    private readonly atlasWidth: number,
    private readonly atlasHeight: number,
  ) {}

  /** Semua geometri seterusnya masuk ke mesh kedai (boleh dipudar) sehingga `shopEnd()`. */
  shopBegin() {
    this.group = this.shopParts;
  }

  shopEnd() {
    this.group = null;
  }

  private solidTarget() {
    return this.group ?? this.solidParts;
  }

  box(w: number, h: number, d: number, x: number, y: number, z: number, hex: string, rotY = 0, rotX = 0) {
    const geometry = new BoxGeometry(w, h, d);
    if (rotX) geometry.rotateX(rotX);
    if (rotY) geometry.rotateY(rotY);
    geometry.translate(x, y, z);
    this.solidTarget().push(painted(geometry, hex));
  }

  rounded(w: number, h: number, d: number, radius: number, x: number, y: number, z: number, hex: string, rotY = 0) {
    const geometry = new RoundedBoxGeometry(w, h, d, 1, radius);
    if (rotY) geometry.rotateY(rotY);
    geometry.translate(x, y, z);
    this.solidTarget().push(painted(geometry, hex));
  }

  cylinder(rTop: number, rBottom: number, h: number, x: number, y: number, z: number, hex: string, radial = 8) {
    const geometry = new CylinderGeometry(rTop, rBottom, h, radial, 1);
    geometry.translate(x, y, z);
    this.solidTarget().push(painted(geometry, hex));
  }

  tube(points: readonly Point3[], radius: number, hex: string, radial = 6, tubular = 10) {
    const curve = new CatmullRomCurve3(points.map(([x, y, z]) => new Vector3(x, y, z)));
    const geometry = new TubeGeometry(curve, tubular, radius, radial, false);
    this.solidTarget().push(painted(geometry, hex));
  }

  glassBox(w: number, h: number, d: number, x: number, y: number, z: number) {
    this.glassParts.push(new BoxGeometry(w, h, d).translate(x, y, z));
  }

  /**
   * Satah bertekstur atlas: rotX/rotY (radian) diputar sebelum dialih ke (x, y, z).
   * `sign` benar = papan tanda/papan nama (emissive minimum waktu siang);
   * palsu = panel lampu dan lantai bercahaya (pudar bersama lampu malam).
   */
  glowPlane(
    w: number,
    h: number,
    x: number,
    y: number,
    z: number,
    region: AtlasRegion,
    rotX = 0,
    rotY = 0,
    sign = false,
  ) {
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
    (sign ? this.signParts : this.glowParts).push(geometry);
  }

  /** Satah mendatar bercahaya (lantai di bawah kanopi) menghadap ke atas: rotX = −π/2. */
  glowFloor(w: number, d: number, x: number, y: number, z: number, region: AtlasRegion) {
    this.glowPlane(w, d, x, y, z, region, -Math.PI / 2);
  }

  build(): {
    solid: BufferGeometry;
    glass: BufferGeometry;
    glow: BufferGeometry;
    shop: BufferGeometry;
  } {
    return {
      solid: merged(this.solidParts),
      glass: merged(this.glassParts),
      glow: this.mergedGlow(),
      shop: merged(this.shopParts),
    };
  }

  /**
   * Panel lampu/lantai bercahaya dan papan tanda dalam satu geometri: kumpulan
   * bahan 0 = lampu/lantai (pudar malam), 1 = papan tanda (emissive siang ≥ 0.35).
   */
  private mergedGlow(): BufferGeometry {
    const glow = merged(this.glowParts);
    const sign = merged(this.signParts);
    const empty = (g: BufferGeometry) => g.getAttribute("position") === undefined;
    if (empty(glow) && empty(sign)) {
      glow.dispose();
      sign.dispose();
      return new BufferGeometry();
    }
    if (empty(glow) || empty(sign)) {
      const only = empty(glow) ? sign : glow;
      glow.dispose();
      sign.dispose();
      only.addGroup(0, only.index ? only.index.count : only.getAttribute("position").count, empty(glow) ? 1 : 0);
      return only;
    }
    const geometry = mergeGeometries([glow, sign], true) ?? new BufferGeometry();
    glow.dispose();
    sign.dispose();
    // mergeGeometries memberi indeks bahan ikut kedudukan dalam senarai (0 = lampu, 1 = tanda).
    geometry.groups[0].materialIndex = 0;
    geometry.groups[1].materialIndex = 1;
    return geometry;
  }
}

/** Separuh saiz kotak kedai dalam lot (pejal 4 × 2, tinggi 3.6 m dengan parapet) serta kedudukan z. */
export const SHOP_HALF_X = 4;
export const SHOP_HALF_Z = 2;
export const SHOP_TOP = 3.6;
export const SHOP_Z = -9;

/** Kotak kedai tempatan stesen, dikembangkan `margin` pada semua sisi. */
export function shopBox(margin = 0): Aabb {
  return {
    minX: -SHOP_HALF_X - margin,
    maxX: SHOP_HALF_X + margin,
    minY: margin > 0 ? -margin : 0,
    maxY: SHOP_TOP + margin,
    minZ: SHOP_Z - SHOP_HALF_Z - margin,
    maxZ: SHOP_Z + SHOP_HALF_Z + margin,
  };
}

/**
 * Adakah segmen `a` → `b` memotong kotak `box` (termasuk hujung dan satah
 * kotak)? Kaedah papak; segmen sifar diuji sebagai titik.
 */
export function segmentIntersectsBox(a: P3, b: P3, box: Aabb): boolean {
  let tNear = 0;
  let tFar = 1;
  const axes: [number, number, number, number][] = [
    [a.x, b.x, box.minX, box.maxX],
    [a.y, b.y, box.minY, box.maxY],
    [a.z, b.z, box.minZ, box.maxZ],
  ];
  for (const [e, f, lo, hi] of axes) {
    const d = f - e;
    if (d === 0) {
      if (e < lo || e > hi) return false;
      continue;
    }
    const t1 = (lo - e) / d;
    const t2 = (hi - e) / d;
    tNear = Math.max(tNear, Math.min(t1, t2));
    tFar = Math.min(tFar, Math.max(t1, t2));
    if (tNear > tFar) return false;
  }
  return true;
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

/** Keamatan emissive minimum papan tanda pada waktu siang (G3). */
export const SIGN_DAY_EMISSIVE = 0.35;
/** Keamatan emissive panel lampu/lantai bercahaya waktu malam penuh. */
export const LAMP_NIGHT_EMISSIVE = 2.4;

/**
 * Keamatan emissive bahan tanda/lampu: papan tanda kekal ≥ 0.35 waktu siang
 * (0.35 → 2.4 waktu malam); panel lampu dan lantai bercahaya 0 siang → 2.4 malam.
 */
export function stationEmissive(lampFade: number, sign: boolean): number {
  return sign
    ? SIGN_DAY_EMISSIVE + lampFade * (LAMP_NIGHT_EMISSIVE - SIGN_DAY_EMISSIVE)
    : lampFade * LAMP_NIGHT_EMISSIVE;
}

/** Pudar lampu malam 0…1 mengikut `lampsOn`, kadar sama untuk semua stesen. */
export function stepLampFade(current: number, lampsOn: boolean, delta: number): number {
  const target = lampsOn ? 1 : 0;
  return current + Math.sign(target - current) * Math.min(delta, Math.abs(target - current));
}
