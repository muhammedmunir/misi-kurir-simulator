import { playerState } from "@/components/3d/PlayerController";
import type { NamaIkon } from "@/components/Ikon";
import { isPallet } from "@/delivery/pallet";
import { INGGERIS } from "@/lib/bahasa";
import { pendingCargo } from "@/lib/delivery-system";
import { remoteColor, remoteView } from "@/lib/online-remotes";
import { useOnlineWorld } from "@/lib/online-world";
import { isProfileOpen } from "@/lib/profile-panel";
import { IKON_TEMPAT, tempatTerbuka, useTempat } from "@/malam/tempat";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { modelOf, namaKenderaan } from "@/vehicles/catalog";
import { useCharging } from "@/vehicles/charge-session";
import { CHARGE_STATIONS } from "@/vehicles/charge-stations";
import { FUEL_STATIONS, useFuelStation } from "@/vehicles/fuel-stations";
import { WAREHOUSE } from "@/warehouse/warehouse-logic";
import { isIndustrialPosition } from "@/world/industrial";
import { useEffect, useRef } from "react";
import { ButangPeta } from "./PetaPenuh";
import { laluanSemasa } from "./laluan-semasa";
import { SEMPADAN, WARNA_MINI, gambarBandar, lukisIkon, lukisLaluan, lukisPemain } from "./lukis-bandar";
import { clampToRadius, julatPeta, tanpaTindih, toMinimap } from "./minimap-math";
import { deliveryNavPosition } from "./nav";

/** Peta telefon separuh saiz peta desktop. Tanda sebesar desktop menutup jalan di bawahnya. */
const PETA_KECIL = 120;
const UTARA = INGGERIS ? "N" : "U";

/**
 * Minimap bulat, arah hadapan ke atas. Dilukis terus ke kanvas pada ~15 Hz
 * (tiada render semula React). Hanya yang membantu pemandu sekarang: jalan, laluan, alamat dengan parsel,
 * kenderaan yang ditinggalkan dan gudang (di tepi jika jauh), serta stesen dan kedai yang dekat.
 */
export function Minimap() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    let julat = julatPeta(true, 0, false);
    let turun = 0;
    let masa = performance.now();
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
      const p = playerState.getPosition();
      const h = playerState.getHeading();
      const kaki = playerState.isOnFoot();
      const kini = performance.now();
      const sasaranJulat = julatPeta(kaki, playerState.getSpeed(), isIndustrialPosition(p));
      julat += (sasaranJulat - julat) * (1 - Math.exp(-Math.min(1, (kini - masa) / 1000) * 2));
      masa = kini;
      const k = r / julat;
      // Pemandu perlu melihat ke hadapan, jadi kenderaannya duduk di bawah tengah peta.
      turun += ((kaki ? 0 : 0.3) - turun) * 0.12;
      const py = r * (1 + turun);
      const skrin = (x: number, z: number) => {
        const q = toMinimap({ x, z }, p, h);
        return { x: r + q.x * k, y: py + q.y * k };
      };
      /** Titik di luar bulatan ditarik ke tepinya. */
      const tepi = (x: number, z: number, had: number) => {
        const q = skrin(x, z);
        const c = clampToRadius({ x: q.x - r, y: q.y - r }, had);
        return { x: r + c.x, y: r + c.y, luar: c.clamped };
      };

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);
      ctx.save();
      ctx.beginPath();
      ctx.arc(r, r, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = WARNA_MINI.tanah;
      ctx.fillRect(0, 0, size, size);

      // Bandar yang sudah dilukis, dipusing supaya arah hadapan ke atas (matriks sama dengan `toMinimap`).
      const c = Math.cos(h) * k * dpr;
      const s = Math.sin(h) * k * dpr;
      ctx.setTransform(-c, -s, s, -c, r * dpr + p.x * c - p.z * s, py * dpr + p.x * s + p.z * c);
      ctx.drawImage(gambarBandar(), SEMPADAN.x, SEMPADAN.z, SEMPADAN.w, SEMPADAN.d);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      lukisLaluan(
        ctx,
        laluanSemasa().map((t) => skrin(t.x, t.z)),
        kecil ? 4 : 5,
      );

      // Alamat yang mempunyai parsel, kemudian kenderaan sendiri, gudang dan akhir sekali kedai.
      const pending = pendingCargo(session);
      const targets = new Set(pending.map((pk) => session.targets[pk.id]));
      const palletTargets = new Set(pending.filter(isPallet).map((pk) => session.targets[pk.id]));
      const alamat = useDeliveryStore
        .getState()
        .zones.filter((z) => z.type === "delivery" && targets.has(z.id))
        .map((z) => deliveryNavPosition(z, palletTargets.has(z.id)));
      const { activeVehicleId } = useGameStateStore.getState();
      const jenis = namaKenderaan(activeVehicleId);
      const ikon = kecil ? 14 : 19;
      type Tanda = { x: number; y: number; luar: boolean; saiz: number; nama?: NamaIkon; latar: string; warna: string };
      const tanda: Tanda[] = [];
      const letak = (
        q: { x: number; z: number },
        nama: NamaIkon | undefined,
        latar: string,
        warna: string,
        wajib = false,
      ) => {
        const t = tepi(q.x, q.z, r - ikon / 2 - 2);
        // Kedai dan stesen di luar bulatan tidak ditarik ke tepi; hanya tempat yang perlu dituju.
        if (!t.luar || wajib) tanda.push({ ...t, saiz: nama ? ikon : ikon * 0.72, nama, latar, warna });
      };
      for (const q of alamat) letak(q, undefined, "#ffc21a", "#151515", true);
      if (kaki) {
        const m = playerState.getMotor();
        letak(m, jenis, "#1f49b6", "#ffffff", true);
      }
      letak(WAREHOUSE.center, "gudang", settings.colorblindMode ? "#8cc4ff" : "#8fe0b5", "#151515", true);
      const tenaga = modelOf(activeVehicleId)?.energy;
      if (tenaga === "petrol")
        for (const { position } of FUEL_STATIONS) letak(position, "minyak", "#ffffff", "#151515");
      if (tenaga === "elektrik")
        for (const { position } of CHARGE_STATIONS) letak(position, "bateri", "#ffffff", "#151515");
      const { tuju } = useTempat.getState();
      const tempat = tempatTerbuka(useOnlineWorld.getState().active);
      if (tuju && tempat.includes(tuju)) letak(tuju.position, IKON_TEMPAT[tuju.jenis], "#ffffff", "#151515", true);
      for (const { jenis, position } of tempat) letak(position, IKON_TEMPAT[jenis], "#ffffff", "#151515");
      for (const t of tanpaTindih(tanda).reverse()) {
        if (t.nama) {
          lukisIkon(ctx, t.nama, t.x, t.y, t.saiz, t.latar, t.warna);
          continue;
        }
        ctx.fillStyle = t.latar;
        ctx.strokeStyle = "#151515";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.saiz / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();

      // Utara di tepi bulatan; arah −z ialah utara pada peta penuh.
      const utara = toMinimap({ x: 0, z: -1 }, { x: 0, z: 0 }, h);
      const u = { x: r + utara.x * (r - 7), y: r + utara.y * (r - 7) };
      ctx.font = `700 ${kecil ? 10 : 13}px "Barlow Semi Condensed", Arial, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#151515";
      ctx.strokeText(UTARA, u.x, u.y);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(UTARA, u.x, u.y);

      for (const remote of remoteView.current) {
        const c = tepi(remote.x, remote.z, r - 7);
        ctx.globalAlpha = remote.opacity;
        ctx.fillStyle = remoteColor(remote.id);
        ctx.strokeStyle = "#0b0b10";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(c.x, c.y, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // Pemain: anak panah sentiasa ke atas.
      lukisPemain(ctx, r, py, 0, kecil ? 0.78 : 1);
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
