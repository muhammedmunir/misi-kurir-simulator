import { playerState } from "@/components/3d/PlayerController";
import { ROAD_LINES, ROAD_WIDTH, WORLD_RING } from "@/components/3d/road-tiles";
import { pendingCargo } from "@/lib/delivery-system";
import { isProfileOpen } from "@/lib/profile-panel";
import { useDeliveryStore } from "@/store/delivery";
import { FUEL_STATIONS, useFuelStation } from "@/vehicles/fuel-stations";
import { WAREHOUSE } from "@/warehouse/warehouse-logic";
import { useEffect, useRef } from "react";
import { MINIMAP_RANGE, clampToRadius, toMinimap } from "./minimap-math";

const EDGE = WORLD_RING + ROAD_WIDTH / 2;
const TERRAIN = [
  [-250, -250, 250, -EDGE, "#35582e"],
  [176, -250, 201, 250, "#396c7a"],
  [-250, EDGE, 176, 250, "#587c32"],
  [-250, -EDGE, -EDGE, EDGE, "#6d7c46"],
] as const;

/**
 * Minimap bulat, arah hadapan ke atas. Dilukis terus ke kanvas pada ~15 Hz
 * (tiada render semula React). Jalan, gudang (hijau), alamat dengan parsel
 * (amber; di tepi jika jauh) dan alamat lain (kelabu). Disorok semasa panel terbuka.
 */
export function Minimap() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const draw = () => {
      const { playerPos, session, handoverPreview } = useDeliveryStore.getState();
      const hidden =
        playerPos === null ||
        session.panelOpen ||
        session.handover !== null ||
        handoverPreview !== undefined ||
        session.summary != null ||
        isProfileOpen() ||
        useFuelStation.getState().station !== null;
      if (wrapRef.current) wrapRef.current.style.visibility = hidden ? "hidden" : "visible";
      if (hidden) return;

      const size = canvas.clientWidth;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(size * dpr)) {
        canvas.width = Math.round(size * dpr);
        canvas.height = Math.round(size * dpr);
      }
      const r = size / 2;
      const k = r / MINIMAP_RANGE; // piksel per meter
      const p = playerState.getPosition();
      const h = playerState.getHeading();
      const proj = (x: number, z: number) => toMinimap({ x, z }, p, h);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);
      ctx.save();
      ctx.beginPath();
      ctx.arc(r, r, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = "#4d7438";
      ctx.fillRect(0, 0, size, size);

      const trace = (points: readonly [number, number][]) => {
        points.forEach(([x, z], i) => {
          const a = proj(x, z);
          if (i === 0) ctx.moveTo(r + a.x * k, r + a.y * k);
          else ctx.lineTo(r + a.x * k, r + a.y * k);
        });
      };
      for (const [x0, z0, x1, z1, color] of TERRAIN) {
        ctx.beginPath();
        trace([
          [x0, z0],
          [x1, z0],
          [x1, z1],
          [x0, z1],
        ]);
        ctx.fillStyle = color;
        ctx.fill();
      }

      ctx.strokeStyle = "#5c5e63";
      ctx.lineWidth = ROAD_WIDTH * k;
      ctx.lineCap = "butt";
      ctx.lineJoin = "miter";
      ctx.beginPath();
      const b = WORLD_RING;
      trace([
        [-b, -b],
        [b, -b],
        [b, b],
        [-b, b],
      ]);
      ctx.closePath();
      for (const v of ROAD_LINES) {
        trace([
          [v, -b],
          [v, b],
        ]);
        trace([
          [-b, v],
          [b, v],
        ]);
      }
      ctx.stroke();

      // Gudang.
      const wh = proj(WAREHOUSE.center.x, WAREHOUSE.center.z);
      ctx.fillStyle = "#22c55e";
      ctx.beginPath();
      ctx.arc(r + wh.x * k, r + wh.y * k, 5, 0, Math.PI * 2);
      ctx.fill();

      // Simbol pam: badan, skrin dan muncung.
      for (const { position } of FUEL_STATIONS) {
        const q = proj(position.x, position.z);
        const x = r + q.x * k;
        const y = r + q.y * k;
        ctx.fillStyle = "#ffe0a2";
        ctx.fillRect(x - 4, y - 5, 7, 10);
        ctx.fillRect(x + 3, y - 2, 3, 2);
        ctx.fillStyle = "#28251f";
        ctx.fillRect(x - 3, y - 4, 5, 3);
      }

      // Alamat: amber jika ada parsel menunggu, kelabu jika tidak.
      const targets = new Set(pendingCargo(session).map((pk) => session.targets[pk.id]));
      for (const z of useDeliveryStore.getState().zones) {
        if (z.type !== "delivery") continue;
        const active = targets.has(z.id);
        const q = proj(z.position.x, z.position.z);
        if (!active) {
          ctx.fillStyle = "rgba(200, 200, 210, 0.55)";
          ctx.beginPath();
          ctx.arc(r + q.x * k, r + q.y * k, 2.5, 0, Math.PI * 2);
          ctx.fill();
          continue;
        }
        const c = clampToRadius({ x: q.x * k, y: q.y * k }, r - 7);
        ctx.fillStyle = "#f59e0b";
        ctx.strokeStyle = "#0b0b10";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(r + c.x, r + c.y, c.clamped ? 4 : 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();

      // Pemain: anak panah di tengah, sentiasa ke atas.
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#0b0b10";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(r, r - 8);
      ctx.lineTo(r + 6, r + 6);
      ctx.lineTo(r, r + 3);
      ctx.lineTo(r - 6, r + 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    };

    draw();
    const id = window.setInterval(draw, 66);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="minimap" ref={wrapRef} aria-hidden="true">
      <canvas ref={canvasRef} className="minimap__canvas" />
    </div>
  );
}
