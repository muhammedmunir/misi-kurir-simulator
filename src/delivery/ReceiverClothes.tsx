import { CHARACTER_SETS, useCharacterSet } from "@/components/3d/character-style";
import { BoxGeometry, SphereGeometry } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Outfit } from "./receiver-look";

type Garment = Exclude<Outfit, "biasa">;

function clothes(outfit: Garment) {
  const parts = [];
  const box = (w: number, h: number, d: number, x: number, y: number, z: number) =>
    new BoxGeometry(w, h, d).translate(x, y, z);
  if (outfit === "apron") {
    parts.push(box(0.26, 0.15, 0.038, 0, 0.26, 0.184));
    parts.push(box(0.17, 0.09, 0.038, 0, 0.37, 0.184));
  } else if (outfit === "kot-putih") {
    parts.push(box(0.129, 0.22, 0.065, -0.077, 0.31, 0.165));
    parts.push(box(0.129, 0.22, 0.065, 0.077, 0.31, 0.165));
  } else {
    parts.push(box(0.27, 0.19, 0.06, 0, 0.32, 0.168));
    parts.push(
      new SphereGeometry(1, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.21, 0.115, 0.19).translate(0, 0.955, 0),
    );
    parts.push(box(0.44, 0.025, 0.4, 0, 0.955, 0.025));
  }
  const geometry = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return geometry;
}

const geometries = { apron: clothes("apron"), "kot-putih": clothes("kot-putih"), "baju-kerja": clothes("baju-kerja") };
const realisticWorkwear = new BoxGeometry(0.27, 0.19, 0.06).translate(0, 0.32, 0.168);
const colors = { apron: "#9a482d", "kot-putih": "#fffdf2", "baju-kerja": "#39566a" };

export function ReceiverClothes({ outfit, name, female }: { outfit: Outfit; name: string; female: boolean }) {
  const set = useCharacterSet((s) => s.id);
  if (outfit === "biasa") return null;
  const height = CHARACTER_SETS[set].height * ((female ? 1.66 : 1.72) / 1.75);
  const fitted = set === "realistik";
  const scale = fitted ? 1 : height;
  const geometry = fitted && outfit === "baju-kerja" ? realisticWorkwear : geometries[outfit];
  return (
    <mesh
      name={name}
      geometry={geometry}
      position={fitted ? [0, height * 0.68 - 0.31, female ? -0.048 : -0.014] : undefined}
      scale={[scale, scale, scale]}
      dispose={null}
    >
      <meshStandardMaterial color={colors[outfit]} roughness={0.88} />
    </mesh>
  );
}
