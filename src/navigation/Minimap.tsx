import { playerState } from "@/components/3d/PlayerController";
import { isPallet } from "@/delivery/pallet";
import { pendingCargo } from "@/lib/delivery-system";
import { remoteColor, remoteView } from "@/lib/online-remotes";
import { useOnlineWorld } from "@/lib/online-world";
import { isProfileOpen } from "@/lib/profile-panel";
import { IKON_TEMPAT, tempatTerbuka } from "@/malam/tempat";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { useCharging } from "@/vehicles/charge-session";
import { CHARGE_STATIONS } from "@/vehicles/charge-stations";
import { FUEL_STATIONS, useFuelStation } from "@/vehicles/fuel-stations";
import { WAREHOUSE } from "@/warehouse/warehouse-logic";
import { isIndustrialPosition } from "@/world/industrial";
import { useEffect, useRef } from "react";
import { ButangPeta } from "./PetaPenuh";
import { laluanSemasa } from "./laluan-semasa";
import { SEMPADAN, WARNA, gambarBandar, lukisIkon, lukisLaluan, lukisPemain } from "./lukis-bandar";
import { MINIMAP_RANGE, clampToRadius, toMinimap } from "./minimap-math";
import { deliveryNavPosition } from "./nav";

/** Peta telefon separuh saiz peta desktop. Tanda sebesar desktop menutup jalan di bawahnya. */
const PETA_KECIL = 120;

/**
 * Minimap bulat, arah hadapan ke atas. Dilukis terus ke kanvas pada ~15 Hz
 * (tiada render semula React). Bandar dan laluan jalan, gudang, stesen, alamat dengan
 * parsel (amber; di tepi jika jauh) dan alamat lain. Disorok semasa panel terbuka.
 */
export function Minimap() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const draw = () => {
      const { settings } = useGameStateStore.getState();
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
      const kecil = size < PETA_KECIL;
      const ikon = kecil ? 9 : 16;
      const p = playerState.getPosition();
      const k = r / (isIndustrialPosition(p) ? MINIMAP_RANGE * 1.5 : MINIMAP_RANGE);
      const h = playerState.getHeading();
      const proj = (x: number, z: number) => toMinimap({ x, z }, p, h);
      const skrin = (x: number, z: number) => {
        const q = proj(x, z);
        return { x: r + q.x * k, y: r + q.y * k };
      };

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);
      ctx.save();
      ctx.beginPath();
      ctx.arc(r, r, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = WARNA.tanah;
      ctx.fillRect(0, 0, size, size);

      // Bandar yang sudah dilukis, dipusing supaya arah hadapan ke atas (matriks sama dengan `toMinimap`).
      const c = Math.cos(h) * k * dpr;
      const s = Math.sin(h) * k * dpr;
      ctx.setTransform(-c, -s, s, -c, r * dpr + p.x * c - p.z * s, r * dpr + p.x * s + p.z * c);
      ctx.drawImage(gambarBandar(), SEMPADAN.x, SEMPADAN.z, SEMPADAN.w, SEMPADAN.d);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      lukisLaluan(
        ctx,
        laluanSemasa().map((t) => skrin(t.x, t.z)),
        kecil ? 3 : 4,
      );

      // Gudang.
      const wh = skrin(WAREHOUSE.center.x, WAREHOUSE.center.z);
      ctx.fillStyle = "#22c55e";
      ctx.strokeStyle = "#151515";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(wh.x, wh.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      lukisIkon(ctx, "gudang", wh.x, wh.y, kecil ? 12 : 16, settings.colorblindMode ? "#8cc4ff" : "#8fe0b5", "#151515");

      for (const { position } of FUEL_STATIONS) {
        const q = skrin(position.x, position.z);
        lukisIkon(ctx, "minyak", q.x, q.y, ikon, "#ffffff", "#151515");
      }
      for (const { position } of CHARGE_STATIONS) {
        const q = skrin(position.x, position.z);
        lukisIkon(ctx, "bateri", q.x, q.y, ikon, "#ffffff", "#151515");
      }

      for (const { jenis, position } of tempatTerbuka(useOnlineWorld.getState().active)) {
        const q = skrin(position.x, position.z);
        lukisIkon(ctx, IKON_TEMPAT[jenis], q.x, q.y, ikon, "#ffffff", "#151515");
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
          ctx.fillStyle = "#5c5c5c";
          ctx.beginPath();
          if (z.areaCode === "industri") {
            ctx.rect(r + q.x * k - 3, r + q.y * k - 3, 6, 6);
          } else {
            ctx.arc(r + q.x * k, r + q.y * k, kecil ? 1.5 : 2.5, 0, Math.PI * 2);
          }
          ctx.fill();
          continue;
        }
        const c = clampToRadius({ x: q.x * k, y: q.y * k }, r - 7);
        ctx.fillStyle = "#ffc21a";
        ctx.strokeStyle = "#0b0b10";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(r + c.x, r + c.y, c.clamped || kecil ? 4 : 5.5, 0, Math.PI * 2);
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
      lukisPemain(ctx, r, r, 0, kecil ? 0.6 : 0.85);
    };

    draw();
    const id = window.setInterval(draw, 66);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="minimap" ref={wrapRef}>
      <ButangPeta>
        <canvas ref={canvasRef} className="minimap__canvas" />
      </ButangPeta>
    </div>
  );
}
