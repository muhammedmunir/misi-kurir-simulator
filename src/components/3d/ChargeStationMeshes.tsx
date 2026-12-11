import { CHARGE_STATIONS, type ChargeStation } from "@/vehicles/charge-stations";
import { useEffect, useMemo } from "react";
import { BoxGeometry, type BufferGeometry, Color, Float32BufferAttribute } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

function stationGeometry({ halfX, halfZ, kind }: ChargeStation) {
  const structure: BufferGeometry[] = [];
  const lamps: BufferGeometry[] = [];
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, hex: string) => {
    const geometry = new BoxGeometry(w, h, d).translate(x, y, z);
    const color = new Color(hex);
    const colors = new Float32Array(geometry.getAttribute("position").count * 3);
    for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i);
    geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
    structure.push(geometry);
  };
  const accent = "#228d79";
  box(2 * halfX, 0.04, 2 * halfZ, 0, 0.025, 0, "#3b4641");
  box(8.6, 0.24, 3.6, 0, 3, -1.6, accent);
  for (const x of [-3.9, 3.9]) {
    box(0.24, 2.9, 0.24, x, 1.45, -2.8, "#c5d0c9");
    box(0.08, 0.025, 4.1, x, 0.055, 1.15, "#b4d8c8");
  }
  if (kind === "cas") {
    for (const x of [-2.2, 2.2]) {
      box(0.55, 1.35, 0.48, x, 0.68, -2.5, accent);
      box(0.09, 0.75, 0.11, x + 0.3, 0.69, -2.33, "#243c35");
      lamps.push(new BoxGeometry(0.32, 0.13, 0.02).translate(x, 1.08, -2.25));
    }
  } else {
    box(3.8, 1.65, 0.65, 0, 0.83, -2.55, "#243c35");
    for (const x of [-1.35, -0.45, 0.45, 1.35]) {
      box(0.65, 0.79, 0.38, x, 0.99, -2.23, accent);
      lamps.push(new BoxGeometry(0.35, 0.07, 0.02).translate(x, 1.19, -2.03));
    }
  }
  lamps.push(new BoxGeometry(5.6, 0.055, 0.035).translate(0, 2.98, 0.22));
  const solid = mergeGeometries(structure);
  const lit = mergeGeometries(lamps);
  for (const part of [...structure, ...lamps]) part.dispose();
  return { solid, lit };
}

function ChargeStationMesh({ station }: { station: ChargeStation }) {
  const { solid, lit } = useMemo(() => stationGeometry(station), [station]);
  useEffect(
    () => () => {
      solid.dispose();
      lit.dispose();
    },
    [solid, lit],
  );
  return (
    <group position={[station.position.x, 0, station.position.z]}>
      <mesh geometry={solid}>
        <meshStandardMaterial vertexColors />
      </mesh>
      <mesh geometry={lit}>
        <meshStandardMaterial color="#78c7aa" emissive="#58ce9d" emissiveIntensity={0.8} />
      </mesh>
    </group>
  );
}

export function ChargeStationMeshes() {
  return CHARGE_STATIONS.map((station) => <ChargeStationMesh key={station.id} station={station} />);
}
