import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DynamicDrawUsage,
  Float32BufferAttribute,
  type Matrix4,
  type MeshStandardMaterial,
  Quaternion,
  Vector3,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type Point = [number, number, number];
export const tyre = "#242629",
  chrome = "#c4cdd1",
  trim = "#30363d",
  tail = "#be2228",
  lens = "#f2eedb",
  glass = "#41617a";

export function colored(g: BufferGeometry, hex: string) {
  const c = new Color(hex);
  const n = g.getAttribute("position").count;
  const rgb = new Float32Array(3 * n);
  const uv = new Float32Array(2 * n);
  // Pusat petak atlas Car Kit untuk kaca, lampu dan kemasan cerah.
  const u = hex === glass ? 0.03125 : hex === tail ? 0.28125 : 0.78125;
  const v = hex === glass ? 0.16 : hex === tail ? 0.86 : hex === lens ? 0.52 : 0.507;
  const lamp = hex === tail ? 1 : hex === lens ? -1 : 0;
  for (let i = 0; i < n; i++) {
    c.toArray(rgb, 3 * i);
    uv[2 * i] = u;
    uv[2 * i + 1] = v;
  }
  g.setAttribute("color", new Float32BufferAttribute(rgb, 3));
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  g.setAttribute("lamp", new Float32BufferAttribute(new Float32Array(n).fill(lamp), 1));
  return g;
}

export function tube(a: Point, b: Point, r: number, hex: string, segments = 8) {
  const from = new Vector3(...a);
  const to = new Vector3(...b);
  const delta = to.clone().sub(from);
  const g = new CylinderGeometry(r, r, delta.length(), segments);
  g.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), delta.normalize()));
  return colored(g.translate(...from.lerp(to, 0.5).toArray()), hex);
}
export function block(p: Point, size: Point, hex: string) {
  return colored(new BoxGeometry(...size).translate(...p), hex);
}

// Keratan rentas mengikut ketinggian. Bucu penjuru membentuk garis bahu dan panel tirus.
type Section = [y: number, halfWidth: number, back: number, front: number, corner: number];
export function shell(hex: string, sections: Section[]) {
  const xyz: number[] = [];
  const indices: number[] = [];
  for (const [y, x, b, f, r] of sections) {
    const k = xyz.length / 3;
    xyz.push(x, y, f - r, x - r, y, f, r - x, y, f, -x, y, f - r, -x, y, b + r, r - x, y, b, x - r, y, b, x, y, b + r);
    if (k)
      for (let i = 0; i < 8; i++) {
        const a = k + i;
        const b = k + ((i + 1) % 8);
        indices.push(a - 8, a, b, b, b - 8, a - 8);
      }
  }
  // Asingkan normal penutup daripada sisi.
  for (const top of [false, true]) {
    const k = xyz.length / 3;
    const start = top ? (sections.length - 1) * 24 : 0;
    xyz.push(...xyz.slice(start, start + 24));
    for (let i = 1; i < 7; i++) indices.push(k, k + i + Number(top), k + i + Number(!top));
  }
  const g = new BufferGeometry();
  g.setIndex(indices);
  g.setAttribute("position", new Float32BufferAttribute(xyz, 3));
  g.computeVertexNormals();
  return colored(g, hex);
}
export function bevel([x, y, z]: Point, [w, h, d]: Point, hex: string, r = 0.02) {
  const a = w / 2;
  const b = h / 2;
  const c = d / 2;
  return shell(hex, [
    [-b, a - r, -c + r, c - r, r],
    [-b + r, a, -c, c, 2 * r],
    [b - r, a, -c, c, 2 * r],
    [b, a - r, -c + r, c - r, r],
  ]).translate(x, y, z);
}

export function cargo([x, y, z]: Point, [w, h, d]: Point) {
  const amber = "#f59e0b";
  const navy = "#1d3a8a";
  return [
    bevel([x, y, z], [w, h, d], amber, w * 0.047),
    bevel([x, y + h * 0.45, z], [w * 1.035, h * 0.17, d * 1.035], amber, h * 0.03),
    block([x, y + h * 0.35, z], [w + 0.004, 0.013, d + 0.004], navy),
    block([x, y, z - d / 2], [w * 0.68, h * 0.29, 0.008], navy),
    ...[-1, 1].map((side) => block([x + (side * w) / 2, y, z], [0.008, h * 0.29, d * 0.64], navy)),
  ];
}
export function merge(parts: BufferGeometry[]) {
  const g = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  return g;
}

// Bahagian kecil bergerak di hujung penimbal. Tulis daripada koordinat asal
// supaya putaran tidak mengumpul ralat, termasuk dalam laluan bayang.
export function articulated(fixed: BufferGeometry[], moving: BufferGeometry[]) {
  let offset = fixed.reduce((n, g) => n + g.attributes.position.count, 0);
  const offsets = moving.map((g) => {
    const start = offset;
    offset += g.attributes.position.count;
    return start;
  });
  const geometry = merge([...fixed, ...moving]);
  for (const key of ["position", "normal"]) {
    const a = geometry.getAttribute(key);
    if (a instanceof BufferAttribute) a.setUsage(DynamicDrawUsage);
  }
  const v = new Vector3();
  const previous: Matrix4[] = [];
  function pose(part: number, m: Matrix4) {
    if (previous[part]?.equals(m)) return;
    if (previous[part]) previous[part].copy(m);
    else previous[part] = m.clone();
    const start = offsets[part];
    for (const key of ["position", "normal"]) {
      const src = moving[part].getAttribute(key);
      const dst = geometry.getAttribute(key);
      for (let i = 0; i < src.count; i++) {
        v.fromBufferAttribute(src, i);
        if (key === "position") v.applyMatrix4(m);
        else v.transformDirection(m);
        dst.setXYZ(start + i, v.x, v.y, v.z);
      }
      // Jika beberapa bahagian berubah sebelum render, julatnya berkongsi hujung penimbal.
      if (dst instanceof BufferAttribute) {
        const first = Math.min(start * 3, dst.updateRanges[0]?.start ?? Number.POSITIVE_INFINITY);
        dst.clearUpdateRanges();
        dst.addUpdateRange(first, dst.count * 3 - first);
      }
      dst.needsUpdate = true;
    }
  }
  return { geometry, pose };
}

export function lampShader(level: { value: number }, night: { value: number }) {
  return (shader: Parameters<MeshStandardMaterial["onBeforeCompile"]>[0]) => {
    shader.uniforms.braking = level;
    shader.uniforms.nightDrive = night;
    shader.vertexShader = `attribute float lamp; varying float vLamp;\n${shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvLamp=lamp;")}`;
    shader.fragmentShader = `uniform float braking, nightDrive; varying float vLamp;\n${shader.fragmentShader.replace(
      "#include <emissivemap_fragment>",
      `
 #include <emissivemap_fragment>
 totalEmissiveRadiance += max(vLamp,0.)*vec3(1.,.025,.012)*(braking*3.+nightDrive*.35)
 +max(-vLamp,0.)*vec3(1.,.84,.55)*nightDrive*1.6;`,
    )}`;
  };
}

// Keratan superelips. Kuasa kecil meratakan bahu tanpa memutus normal.
export function loft(hex: string, rows: [number, number, number, number][], power = 0.65, n = 12) {
  const pos: number[] = [];
  const idx: number[] = [];
  const curve = (t: number) => Math.sign(t) * Math.abs(t) ** power;
  for (const [y, w, b, f] of rows) {
    const k = pos.length / 3;
    for (let i = 0; i < n; i++) {
      const a = (2 * Math.PI * i) / n;
      pos.push(w * curve(Math.cos(a)), y, (f + b + (f - b) * curve(Math.sin(a))) / 2);
      const l = k + i;
      const r = k + ((i + 1) % n);
      if (k) idx.push(l - n, l, r, r, r - n, l - n);
    }
  }
  const last = pos.length / 3 - n;
  for (let i = 1; i < n - 1; i++) idx.push(0, i, i + 1, last, last + i + 1, last + i);
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return colored(g, hex);
}
export function oval(hex: string, w: number, h: number, depth: number, taper = 0) {
  const g = loft(
    hex,
    [-0.97, -0.52, 0.42, 0.97].map((v) => {
      const r = Math.sqrt(1 - v * v) * (1 + taper * v);
      return [h * v, w * r, -depth * r, depth * r];
    }),
    0.88,
    8,
  );
  return g;
}
