import { lukisIkon } from "@/navigation/lukis-bandar";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";

let bahan: Record<"utama" | "biasa", THREE.SpriteMaterial> | undefined;

function pin(warna: string): THREE.SpriteMaterial {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 160;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#151515";
    ctx.beginPath();
    ctx.moveTo(34, 104);
    ctx.lineTo(64, 156);
    ctx.lineTo(94, 104);
    ctx.fill();
    lukisIkon(ctx, "parsel", 64, 62, 108, warna, "#151515");
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.SpriteMaterial({ map, depthWrite: false });
}

/** Pin yang sama dengan peta, terapung di atas alamat. Ia hilang dari dekat; gelang di tanah sudah memadai. */
export function PinDestinasi({ utama }: { utama: boolean }) {
  const b = useMemo(() => {
    bahan ??= { utama: pin("#ffc21a"), biasa: pin("#c6c6c6") };
    return bahan;
  }, []);
  const sprite = useRef<THREE.Sprite>(null);
  const titik = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera }) => {
    const s = sprite.current;
    if (!s) return;
    const jauh = s.getWorldPosition(titik).distanceTo(camera.position);
    // Sedikit membesar dengan jarak supaya masih terbaca dari hujung jalan.
    const skala = (utama ? 1 : 0.75) * THREE.MathUtils.clamp(jauh / 22, 0.6, 2.4);
    s.visible = jauh > 11;
    s.scale.set(skala, skala * 1.25, 1);
  });
  return <sprite ref={sprite} position={[0, 4.2, 0]} material={utama ? b.utama : b.biasa} />;
}
