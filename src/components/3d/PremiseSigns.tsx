import { KEDAI_RUPA } from "@/world/kedai-rupa";
import { useEffect, useMemo, useRef } from "react";
import { CanvasTexture, PlaneGeometry, SRGBColorSpace } from "three";
import type { Group } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { blockPlacements } from "./city-blocks";
import type { destinationHouses } from "./kenney-building-model";
import { useNearVisibility } from "./near-visibility";

type Address = ReturnType<typeof destinationHouses>[number];
const COLORS = {
  kedai: "#294652",
  kafe: "#663421",
  klinik: "#15513b",
  bengkel: "#433228",
  industri: "#293b42",
  flat: "#35465c",
  rumah: "#35465c",
};

/** Papan nama kedai gunting dan butik; kedua-duanya menghadap −z. */
const kedaiRupa = () =>
  Object.values(KEDAI_RUPA).flatMap(({ nama, lot }) => {
    const p = blockPlacements().find((b) => b.solid && Math.hypot(b.x - lot.x, b.z - lot.z) < 0.5);
    return p ? [{ nama, x: p.x, z: p.z - p.d / 2 - 0.07, w: p.w }] : [];
  });

export function PremiseSigns({ addresses }: { addresses: readonly Address[] }) {
  const group = useRef<Group>(null);
  const points = useMemo(() => addresses.map(({ x, z }) => ({ x, z })), [addresses]);
  useNearVisibility(group, points);
  const batch = useMemo(() => {
    const signs = addresses.filter((h) => h.sign !== null);
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 384;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.scale(0.5, 0.5);
    const papan = (i: number, teks: string, latar: string) => {
      const [col, row] = [i % 2, Math.floor(i / 2)];
      const x = col * 512;
      const y = row * 128;
      ctx.fillStyle = latar;
      ctx.fillRect(x, y, 512, 128);
      ctx.fillStyle = "#fffaf0";
      ctx.font = "bold 42px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(teks, x + 256, y + 64, 460);
      return (plane: PlaneGeometry) => {
        const uv = plane.attributes.uv;
        for (let j = 0; j < uv.count; j++) uv.setXY(j, (col + uv.getX(j)) / 2, (5 - row + uv.getY(j)) / 6);
        return plane;
      };
    };
    const parts = signs.map((h, i) => {
      const petak = papan(i, h.kind === "klinik" ? `✚  ${h.sign}` : (h.sign ?? ""), COLORS[h.kind]);
      const width = Math.min(h.w * 0.8, 6.1);
      const workshop = h.kind === "bengkel";
      const plane = new PlaneGeometry(width, workshop ? 0.92 : width / 5);
      plane.translate(h.x, workshop ? 3.57 : 3.45, h.z + h.d / 2 + (workshop ? 0.21 : 0.07));
      return petak(plane);
    });
    for (const k of kedaiRupa()) {
      const petak = papan(parts.length, k.nama, "#7a2f3a");
      const lebar = Math.min(k.w * 0.8, 6.1);
      parts.push(petak(new PlaneGeometry(lebar, lebar / 5).rotateY(Math.PI).translate(k.x, 3.45, k.z)));
    }
    const geometry = mergeGeometries(parts);
    for (const part of parts) part.dispose();
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    return { geometry, map };
  }, [addresses]);
  useEffect(
    () => () => {
      batch?.geometry.dispose();
      batch?.map.dispose();
    },
    [batch],
  );
  if (!batch) return null;
  return (
    <group ref={group}>
      <mesh geometry={batch.geometry} userData={{ noShadow: true }}>
        <meshBasicMaterial map={batch.map} />
      </mesh>
    </group>
  );
}
