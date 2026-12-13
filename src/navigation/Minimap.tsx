import { playerState } from "@/components/3d/PlayerController";
import { ROAD_LINES, ROAD_WIDTH, WORLD_RING } from "@/components/3d/road-tiles";
import { isPallet } from "@/delivery/pallet";
import { pendingCargo } from "@/lib/delivery-system";
import { remoteColor, remoteView } from "@/lib/online-remotes";
import { isProfileOpen } from "@/lib/profile-panel";
import { useDeliveryStore } from "@/store/delivery";
import { useCharging } from "@/vehicles/charge-session";
import { CHARGE_STATIONS } from "@/vehicles/charge-stations";
import { FUEL_STATIONS, useFuelStation } from "@/vehicles/fuel-stations";
import { WAREHOUSE } from "@/warehouse/warehouse-logic";
import { INDUSTRIAL_AREA, INDUSTRIAL_ROAD_WIDTH, industrialRoadTiles, isIndustrialPosition } from "@/world/industrial";
import { useEffect, useRef } from "react";
import { MINIMAP_RANGE, clampToRadius, toMinimap } from "./minimap-math";

import { deliveryNavPosition } from "./nav";

const INDUSTRIAL_TILES = industrialRoadTiles();
const EDGE = WORLD_RING + ROAD_WIDTH / 2;
const TERRAIN = [
  [-250, -250, 250, -EDGE, "#35582e"],
  [176, -250, 201, INDUSTRIAL_AREA.minZ, "#396c7a"],
  [176, INDUSTRIAL_AREA.maxZ, 201, 250, "#396c7a"],
  [EDGE, INDUSTRIAL_AREA.minZ, INDUSTRIAL_AREA.maxX, INDUSTRIAL_AREA.maxZ, "#797d74"],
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
        useFuelStation.getState().station !== null ||
        useCharging.getState().station !== null;
      if (wrapRef.current) wrapRef.current.style.visibility = hidden ? "hidden" : "visible";
      if (hidden) return;

      const size = canvas.clientWidth;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(size * dpr)) {
        canvas.width = Math.round(size * dpr);
        canvas.height = Math.round(size * dpr);
      }
      const r = size / 2;
      const p = playerState.getPosition();
      const k = r / (isIndustrialPosition(p) ? MINIMAP_RANGE * 1.5 : MINIMAP_RANGE);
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

      ctx.lineWidth = INDUSTRIAL_ROAD_WIDTH * k;
      ctx.beginPath();
      for (const tile of INDUSTRIAL_TILES) {
        const dx = tile.axis === "x" ? tile.len / 2 : 0;
        const dz = tile.axis === "z" ? tile.len / 2 : 0;
        trace([
          [tile.x - dx, tile.z - dz],
          [tile.x + dx, tile.z + dz],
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

      for (const { position, kind } of CHARGE_STATIONS) {
        const q = proj(position.x, position.z);
        const x = r + q.x * k;
        const y = r + q.y * k;
        ctx.fillStyle = "#a2e6ce";
        if (kind === "cas") {
          ctx.fillRect(x - 3, y - 4, 6, 6);
          ctx.fillRect(x - 2, y - 7, 1.5, 3);
          ctx.fillRect(x + 0.5, y - 7, 1.5, 3);
          ctx.fillRect(x - 1, y + 2, 2, 4);
        } else {
          ctx.fillRect(x - 5, y - 4, 4, 8);
          ctx.fillRect(x + 1, y - 4, 4, 8);
          ctx.fillRect(x - 4, y - 6, 2, 2);
          ctx.fillRect(x + 2, y - 6, 2, 2);
        }
      }

      // Alamat: amber jika ada parsel menunggu, kelabu jika tidak.
      const pending = pendingCargo(session);
      const targets = new Set(pending.map((pk) => session.targets[pk.id]));
      const palletTargets = new Set(pending.filter(isPallet).map((pk) => session.targets[pk.id]));
      for (const z of useDeliveryStore.getState().zones) {
        if (z.type !== "delivery") continue;
        const active = targets.has(z.id);
        const { x, z: targetZ } = deliveryNavPosition(z, palletTargets.has(z.id));
        const q = proj(x, targetZ);
        if (!active) {
          ctx.fillStyle = "rgba(200, 200, 210, 0.55)";
          ctx.beginPath();
          if (z.areaCode === "industri") {
            ctx.rect(r + q.x * k - 3, r + q.y * k - 3, 6, 6);
          } else {
            ctx.arc(r + q.x * k, r + q.y * k, 2.5, 0, Math.PI * 2);
          }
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

      for (const remote of remoteView.current) {
        const q = proj(remote.x, remote.z);
        const c = clampToRadius({ x: q.x * k, y: q.y * k }, r - 7);
        ctx.globalAlpha = remote.opacity;
        ctx.fillStyle = remoteColor(remote.id);
        ctx.strokeStyle = "#0b0b10";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(r + c.x, r + c.y, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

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
