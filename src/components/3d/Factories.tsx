import { FACTORY_BODY, INDUSTRIAL_ZONES } from "@/world/industrial";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import {
  BoxGeometry,
  type BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  type Mesh,
  type MeshStandardMaterial,
  PlaneGeometry,
  SRGBColorSpace,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { onCameraOcclusion } from "./camera-occlusion";
import { buildingLayout } from "./city-layout";
import { destinationHouses } from "./kenney-building-model";
import { tambahPelanggar } from "./player/colliders";
import { tandaSalji } from "./salji";

const zinc = "#aab4af";
const steel = "#405451";
const rubber = "#293133";
const glass = "#435f68";
const concrete = "#918f84";
const light = "#f2ebcf";
const cream = "#e3e1ce";
const amber = "#dba44c";
const trim = ["#744733", "#28617a", "#296359"];
const { width, height, depth } = FACTORY_BODY;

/** Indeks kilang pertama dalam `buildingObstacles()`: selepas bangunan bandar dan rumah alamat. */
export const factoryObstacleStart = () => buildingLayout().length + destinationHouses().length;

function lettering() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 512, 256);
    ctx.font = "bold 35px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    INDUSTRIAL_ZONES.forEach(({ name }, i) => {
      ctx.fillStyle = trim[i];
      ctx.fillRect(0, i * 76, 512, 76);
      ctx.fillStyle = cream;
      ctx.fillText(name.toUpperCase(), 256, i * 76 + 39, 478);
    });
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  return map;
}

// Semua bahagian satu kilang menggunakan satu penimbal. Jalur bawah atlas putih untuk warna bucu.
export function factoryGeometry(i: number) {
  const parts: BufferGeometry[] = [];
  const cold = i === 1;
  const cloth = i === 2;
  const accent = trim[i];
  const wall = ["#c4af8c", "#dce2df", "#c4cbbc"][i];
  function add(g: BufferGeometry, hex: string, sign = false) {
    const color = new Color(hex);
    const uv = g.attributes.uv;
    const colors = new Float32Array(uv.count * 3);
    for (let k = 0; k < uv.count; k++) {
      color.toArray(colors, k * 3);
      if (sign) uv.setY(k, 1 - (i * 76 + 3 + (1 - uv.getY(k)) * 70) / 256);
      else uv.setXY(k, hex === light ? 0.25 : 0.5, 0.045);
    }
    g.setAttribute("color", new Float32BufferAttribute(colors, 3));
    parts.push(g);
  }
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, c: string, tilt = 0) =>
    add(new BoxGeometry(w, h, d).rotateZ(tilt).translate(x, y, z), c);
  function cylinder(x: number, y: number, z: number, r: number, h: number, c: string, horizontal = false) {
    const g = new CylinderGeometry(r, r, h, r > 0.25 ? 12 : 6);
    if (horizontal) g.rotateX(Math.PI / 2);
    add(g.translate(x, y, z), c);
  }
  // Tepi lipatan sebenar pada keempat-empat dinding.
  for (let face = 0; face < 4; face++) {
    const side = face % 2 === 1;
    const span = side ? depth : width;
    const length = side ? width : depth;
    const folds = span * (cold ? 2 : 6);
    const sheet = new PlaneGeometry(span, height, folds, 1);
    const p = sheet.attributes.position;
    for (let k = 0; k < p.count; k++) p.setZ(k, (k % (folds + 1)) % 2 ? 0.028 : 0);
    sheet.computeVertexNormals();
    add(sheet.translate(0, height / 2, length / 2).rotateY((face * Math.PI) / 2), wall);
    const band = (x: number, y: number, w: number, h: number, d: number, c: string, offset = 0.06) =>
      add(new BoxGeometry(w, h, d).translate(x, y, length / 2 + offset).rotateY((face * Math.PI) / 2), c);
    band(0, 0.44, span, 0.88, 0.14, concrete);
    band(0, 6.84, span, 0.23, 0.2, accent);
    const bays = side ? 3 : 5;
    for (let j = 0; j < bays; j++) {
      const x = -span / 2 + 2 + 4 * j;
      band(x - 2, 3.5, 0.14, 7, 0.19, zinc);
      if (face === 2 && Math.abs(x) < 5) continue;
      const y = cloth ? 4.8 : 3.95;
      const w = cloth ? 3.91 : 2.97;
      band(x, y, w, 1.36, 0.14, steel);
      band(x, y, w - 0.14, 1.2, 0.09, glass, 0.115);
      for (const dx of [-1, 0, 1]) band(x + (dx * w) / 4, y, 0.048, 1.24, 0.06, cream, 0.156);
      band(x, y + 0.19, w, 0.055, 0.06, zinc, 0.16);
      band(x, y - 0.7, w + 0.13, 0.1, 0.32, cream);
      if (cold) for (const dx of [-1.5, -0.5, 0.5, 1.5]) band(x + dx, 1.98, 0.026, 2.15, 0.06, zinc);
    }
    for (const dir of [-1, 1]) band(dir * (span / 2 - 0.22), 3.45, 0.105, 6.9, 0.16, steel, 0.14);
  }
  // Profil gigi gergaji, dua cerun rendah atau bumbung bertingkat dengan rabung tinggi.
  const slopes = i === 0 ? 4 : 2;
  const run = width / slopes;
  for (let j = 0; j < slopes; j++) {
    const x = -width / 2 + run * (j + 0.5);
    const rise = cloth ? 2.45 : cold ? 0.83 : 1.76;
    const dir = j === 1 && slopes === 2 ? -1 : 1;
    const angle = dir * Math.atan2(rise, run);
    const roof = cloth ? "#386257" : cold ? "#647e89" : "#6c5546";
    box(x, height + rise / 2, 0, Math.hypot(run, rise) + 0.48, 0.17, depth + 0.94, roof, angle);
    for (const side of [-1, 1]) {
      const g = new BoxGeometry(run, rise, 0.12);
      const p = g.attributes.position;
      for (let k = 0; k < p.count; k++) if (p.getX(k) * dir < 0) p.setY(k, -rise / 2);
      g.computeVertexNormals();
      add(g.translate(x, height + rise / 2, (side * depth) / 2), wall);
      box(x, height + rise / 2 - 0.06, side * 6.42, Math.hypot(run, rise) + 0.48, 0.21, 0.11, accent, angle);
    }
    if (i === 0) {
      box(x + run / 2, 7.85, 0, 0.15, 1.78, 12, glass);
      for (let z = -6; z <= 6; z += 2) box(x + run / 2, 7.8, z, 0.2, 1.67, 0.085, zinc);
    }
    for (let z = -6; z <= 6; z += 1.5)
      box(x, height + rise / 2 + 0.093, z, Math.hypot(run, rise), 0.035, 0.05, zinc, angle);
  }
  if (cloth) {
    box(0, 9.68, 0, 2.26, 1.03, 10, glass);
    box(0, 10.27, 0, 2.78, 0.18, 10.5, accent);
    for (let z = -5; z <= 5; z += 2) box(0, 9.7, z, 2.36, 1.12, 0.105, cream);
  }
  for (const side of [-1, 1]) {
    box(side * 10.14, 6.91, 0, 0.24, 0.19, 12.72, steel);
    cylinder(side * 10.16, 3.52, -5.68, 0.093, 6.93, zinc);
    for (const z of [-2, 2]) {
      const top = cloth ? 8.6 : cold ? 7.55 : 8.12;
      cylinder(side * 6.8, top, z, 0.31, 1.16, zinc);
      cylinder(side * 6.8, top + 0.45, z, 0.39, 0.17, steel);
      cylinder(side * 6.8, top + 0.64, z, 0.45, 0.13, zinc);
    }
  }
  // Pintu servis dan paip utiliti di belakang.
  box(-6.1, 1.12, 6.11, 1.28, 2.24, 0.21, accent);
  box(-6.1, 1.6, 6.24, 0.96, 0.62, 0.07, glass);
  box(-5.68, 1, 6.3, 0.06, 0.24, 0.09, zinc);
  box(-6.1, 2.47, 6.26, 1.05, 0.11, 0.32, light);
  for (const y of [1.17, 1.39]) box(2.7, y, 6.21, 12.4, 0.09, 0.09, steel);
  cylinder(8.9, 0.75, 6.21, 0.11, 1.46, zinc);
  // Dok, bidai, tangga dan pelindung getah.
  box(0, 2.63, -6.11, 5.98, 4.26, 0.25, rubber);
  for (let j = 0; j < 12; j++) box(0, 0.98 + j * 0.307, -6.27, 5.47, 0.286, 0.13, j % 3 === 0 ? "#82918d" : zinc);
  box(0, 4.93, -6.94, 7.4, 0.21, 2.23, accent);
  box(0, 5.9, -6.15, 7.6, 1.29, 0.21, steel);
  add(new PlaneGeometry(7.45, 1.14).rotateY(Math.PI).translate(0, 5.9, -6.265), "#ffffff", true);
  box(0, 0.39, -6.5, 6.94, 0.78, 1.06, concrete);
  box(0, 0.8, -6.51, 7.02, 0.07, 1.1, steel);
  for (const side of [-1, 1]) {
    box(side * 2.88, 2.71, -6.42, 0.3, 3.97, cold ? 0.78 : 0.4, cold ? rubber : accent);
    box(side * 2.42, 0.52, -7.09, 0.43, 0.65, 0.19, rubber);
    box(side * 2.42, 0.61, -7.2, 0.34, 0.09, 0.04, amber);
    box(side * 2.16, 4.75, -6.98, 1.12, 0.18, 0.25, light);
    cylinder(side * 3.66, 0.5, -7.24, 0.1, 1, amber);
    cylinder(side * 3.66, 0.76, -7.24, 0.108, 0.14, rubber);
    for (let j = 0; j < 4; j++) box(side * 4.63, 0.016, -8 - j * 1.3, 0.57, 0.012, 0.16, amber, 0);
  }
  for (let j = 0; j < 4; j++) box(-4.53 + j * 0.29, 0.1 * (j + 1), -6.56, 0.3, 0.2 * (j + 1), 0.91, concrete);
  box(-6, 1.12, -6.13, 1.37, 2.24, 0.22, accent);
  box(-6, 1.58, -6.25, 1.05, 0.85, 0.04, glass);
  box(-5.5, 1, -6.3, 0.07, 0.22, 0.12, zinc);
  box(-6, 2.45, -6.48, 2.1, 0.14, 1, steel);
  // Pondok pengawal dan pagar pendek di luar lebar petak.
  box(-8.82, 0.57, -8, 1.89, 1.14, 1.9, wall);
  box(-8.82, 1.74, -8, 1.8, 1.26, 1.81, glass);
  box(-8.82, 2.46, -8, 2.35, 0.19, 2.29, accent, -0.08);
  for (const a of [-1, 1]) for (const b of [-1, 1]) box(-8.82 + a * 0.9, 1.75, -8 + b * 0.9, 0.094, 1.38, 0.094, cream);
  for (const y of [0.41, 0.86]) box(-10, y, -9.7, 5.5, 0.11, 0.09, zinc);
  for (let j = 0; j < 4; j++) box(-12.7 + j * 1.8, 0.55, -9.7, 0.12, 1.1, 0.12, steel);
  for (const x of [5.48, 6.18]) {
    cylinder(x, 0.48, -7.22, 0.31, 0.95, accent);
    for (const y of [0.15, 0.77]) cylinder(x, y, -7.22, 0.328, 0.055, zinc);
  }
  for (let j = 0; j < 3; j++) {
    box(8 + j * 0.65, 0.1, -7.5, 0.18, 0.2, 1.25, "#765237");
    for (let k = 0; k < 2; k++) box(8.66, 0.23, -7.95 + j * 0.32 + k * 0.15, 1.62, 0.071, 0.134, "#b5915c");
  }
  if (i === 0) {
    for (let j = 0; j < 7; j++)
      for (let k = 0; k < 3; k++)
        box(8.54, 0.35 + 0.16 * j, -7.89 + 0.34 * k, 1.49, 0.15, 0.32, (j + k) % 2 ? "#ad7847" : "#cc965e");
    for (const x of [8.05, 9.03]) box(x, 0.87, -7.55, 0.05, 1.21, 1.14, steel);
  } else if (cold) {
    for (const x of [5.8, 8.32]) {
      box(x, 2.05, -6.45, 2.32, 1.66, 0.81, zinc);
      cylinder(x, 2.05, -6.92, 0.67, 0.16, steel, true);
      cylinder(x, 2.05, -7.05, 0.16, 0.15, cream, true);
      for (let k = 0; k < 6; k++) box(x, 2.05, -7.02, 1.24, 0.062, 0.06, concrete, (k * Math.PI) / 6);
      cylinder(x + 1.05, 3.72, -6.36, 0.076, 3.44, steel);
    }
  } else {
    for (const dx of [-1, 1])
      for (const dz of [-1, 1]) box(8.3 + dx * 1.15, 4.26, 3 + dz * 1.15, 0.18, 8.52, 0.18, steel);
    box(8.3, 8.54, 3, 3.48, 0.28, 3.48, steel);
    cylinder(8.3, 10.28, 3, 1.57, 3.26, zinc);
    for (const y of [8.94, 10.1, 11.52]) cylinder(8.3, y, 3, 1.61, 0.09, accent);
    add(new CylinderGeometry(0.34, 1.68, 0.72, 16).translate(8.3, 12.2, 3), accent);
    cylinder(9.97, 5.62, 3, 0.094, 11.24, steel);
  }
  const { lot, parking } = INDUSTRIAL_ZONES[i];
  if (lot && parking)
    for (const side of [-1, 1])
      box(side * parking.halfX, 0.018, parking.z - lot.z, 0.11, 0.01, parking.halfZ * 2, "#ebc77a");
  const merged = mergeGeometries(parts);
  for (const g of parts) g.dispose();
  return merged;
}

/** Dok, pondok pengawal, palang, tong dan palet yang dilukis di hadapan setiap kilang: [x, z, lebar, dalam] setempat. */
const PERABOT = INDUSTRIAL_ZONES.flatMap(({ lot }) =>
  [
    [-0.6, -6.55, 8, 1.1],
    [-8.82, -8, 2, 2],
    [-10, -9.7, 5.5, 0.2],
    [5.83, -7.22, 1.3, 0.7],
    [8.6, -7.6, 1.7, 1.3],
  ].flatMap(([x, z, w, d]) =>
    lot ? [{ minX: lot.x + x - w / 2, maxX: lot.x + x + w / 2, minZ: lot.z + z - d / 2, maxZ: lot.z + z + d / 2 }] : [],
  ),
);

export function Factories() {
  useMemo(() => tambahPelanggar(PERABOT), []);
  const map = useMemo(lettering, []);
  const buildings = useMemo(
    () =>
      INDUSTRIAL_ZONES.map(({ lot, parking }, i) => {
        if (!lot || !parking) throw Error("Lot kilang tidak lengkap");
        return factoryGeometry(i).translate(lot.x, 0, lot.z);
      }),
    [],
  );
  const meshes = useRef<(Mesh | null)[]>([]);
  // Lori yang mengundur ke dok meletakkan kamera di dalam kilang: sorokkan kilang itu, atau lutsinarkan jika ia hanya melintang.
  useLayoutEffect(() => {
    const start = factoryObstacleStart();
    const solid = meshes.current.map((mesh) => mesh?.material as MeshStandardMaterial);
    const glassy = solid.map((material) => {
      const copy = material.clone();
      copy.onBeforeCompile = material.onBeforeCompile;
      copy.transparent = true;
      copy.opacity = 0.22;
      copy.depthWrite = false;
      return copy;
    });
    const stop = onCameraOcclusion((hits, hidden) => {
      meshes.current.forEach((mesh, i) => {
        if (!mesh) return;
        mesh.visible = !hidden.has(start + i);
        mesh.material = hits.has(start + i) ? glassy[i] : solid[i];
      });
    });
    return () => {
      stop();
      meshes.current.forEach((mesh, i) => {
        if (mesh) mesh.material = solid[i];
      });
      for (const material of glassy) material.dispose();
    };
  }, []);
  useEffect(
    () => () => {
      map.dispose();
      for (const g of buildings) g.dispose();
    },
    [map, buildings],
  );
  return (
    <>
      {buildings.map((g, i) => (
        <mesh
          key={g.uuid}
          ref={(mesh) => {
            meshes.current[i] = mesh;
          }}
          name={INDUSTRIAL_ZONES[i].id}
          geometry={g}
          receiveShadow
        >
          <meshStandardMaterial
            ref={tandaSalji}
            vertexColors
            map={map}
            roughness={0.67}
            metalness={0.22}
            onBeforeCompile={(shader) => {
              shader.fragmentShader = shader.fragmentShader.replace(
                "#include <emissivemap_fragment>",
                `#include <emissivemap_fragment>
 if(vMapUv.y>.1)totalEmissiveRadiance+=diffuseColor.rgb*.32;
 else if(vMapUv.x<.3)totalEmissiveRadiance+=diffuseColor.rgb*.83;`,
              );
            }}
          />
        </mesh>
      ))}
    </>
  );
}
