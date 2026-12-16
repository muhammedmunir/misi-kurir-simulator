import { FUEL_STATIONS } from "@/vehicles/fuel-stations";
import { useEffect, useMemo } from "react";
import { BoxGeometry, type BufferGeometry, Color, Float32BufferAttribute } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

type Part = { size: [number, number, number]; position: [number, number, number]; color: string };

function stationParts(): Part[] {
  const parts: Part[] = [
    { size: [14, 0.04, 12], position: [0, 0.02, 0], color: "#545954" },
    { size: [10, 0.3, 7], position: [0, 3.15, 0], color: "#e3a849" },
  ];
  for (const x of [-3.8, 3.8]) {
    const offset = x < 0 ? 1.75 : -1.75;
    parts.push(
      { size: [0.22, 3, 0.22], position: [x, 1.5, 0], color: "#e4ded2" },
      { size: [0.68, 1.3, 0.55], position: [x + offset, 0.65, 0], color: "#f6b743" },
      { size: [0.44, 0.25, 0.025], position: [x + offset, 0.92, 0.28], color: "#272e27" },
    );
  }
  return parts;
}

/** Satu geometri berwarna bucu: sebahagian berasingan dahulu, satu draw call setiap stesen (054a-F). */
function stationGeometry(): BufferGeometry {
  const parts: BufferGeometry[] = [];
  for (const { size, position, color } of stationParts()) {
    const geometry = new BoxGeometry(...size).translate(...position);
    const c = new Color(color);
    const colors = new Float32Array(geometry.getAttribute("position").count * 3);
    for (let i = 0; i < colors.length; i += 3) c.toArray(colors, i);
    geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
    parts.push(geometry);
  }
  const merged = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return merged ?? new BoxGeometry();
}

function FuelStationMesh({ position }: { position: { x: number; z: number } }) {
  const geometry = useMemo(stationGeometry, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <group position={[position.x, 0, position.z]}>
      <mesh geometry={geometry}>
        <meshStandardMaterial vertexColors />
      </mesh>
    </group>
  );
}

export function FuelStationMeshes() {
  return FUEL_STATIONS.map(({ name, position }) => <FuelStationMesh key={name} position={position} />);
}
