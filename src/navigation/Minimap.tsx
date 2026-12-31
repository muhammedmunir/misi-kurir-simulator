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
import { semakSampai } from "./ikut-pemain";
import { laluanSemasa } from "./laluan-semasa";
import { SEMPADAN, WARNA_MINI, gambarBandar, lukisIkon, lukisKawan, lukisLaluan, lukisPemain } from "./lukis-bandar";
import {
  type Kamera,
  barisTanah,
  julatPeta,
  kepitKotak,
  skalaPeta,
  tanpaTindih,
  toMinimap,
  unjur,
} from "./minimap-math";
import { deliveryNavPosition } from "./nav";

/** Peta telefon separuh saiz peta desktop. Tanda sebesar desktop menutup jalan di bawahnya. */
const PETA_KECIL = 170;
/** Lukisan tanah dari atas, sebelum dicondongkan: piksel semeter dan tinggi satu jalur. */
const HALUS = 3;
const JALUR = 2;
const UTARA = INGGERIS ? "N" : "U";

/**
 * Peta mini segi empat, arah hadapan ke atas. Dilukis terus ke kanvas pada ~15 Hz (tiada render semula React).
 * Rata semasa berjalan dan condong semasa memandu, seperti skrin navigasi: pemain duduk rendah dan simpang di
 * hadapan kelihatan lebih awal. Hanya yang membantu sekarang dilukis: jalan, laluan, alamat dengan parsel,
 * kenderaan yang ditinggalkan, gudang dan pemain lain (di tepi jika jauh), serta stesen dan kedai yang dekat.
 */
export function Minimap() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    let julat = julatPeta(true, 0, false);
    let condong = 0;
    const atas = document.createElement("canvas");
    const lukisAtas = atas.getContext("2d");
    if (!lukisAtas) return;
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

      const lebar = canvas.clientWidth;
      const tinggi = canvas.clientHeight;
      if (!lebar) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(lebar * dpr) || canvas.height !== Math.round(tinggi * dpr)) {
        canvas.width = Math.round(lebar * dpr);
        canvas.height = Math.round(tinggi * dpr);
      }
      const kecil = lebar < PETA_KECIL;
      const p = playerState.getPosition();
      const h = playerState.getHeading();
      const kaki = playerState.isOnFoot();
      const kini = performance.now();
      const sasaranJulat = julatPeta(kaki, playerState.getSpeed(), isIndustrialPosition(p));
      julat += (sasaranJulat - julat) * (1 - Math.exp(-Math.min(1, (kini - masa) / 1000) * 2));
      masa = kini;
      condong += ((kaki ? 0 : 1) - condong) * 0.12;
      semakSampai(p);
      // Pemandu perlu melihat ke hadapan, jadi kenderaannya duduk rendah pada peta.
      const y = tinggi * (0.5 + 0.24 * condong);
      const kam: Kamera = { x: lebar / 2, y, k: skalaPeta(y, julat, condong), condong };
      /** Titik di luar peta ditarik ke tepinya. */
      const tepi = (x: number, z: number, jarak: number) => {
        const q = toMinimap({ x, z }, p, h);
        const s = unjur(kam, q);
        // Di belakang kamera peta: hanya arahnya yang masih bermakna.
        const t = s.nampak ? s : { x: kam.x + q.x * 50, y: kam.y + q.y * 50 };
        return kepitKotak(t, kam, lebar, tinggi, jarak);
      };

      // Bandar dan laluan dilukis dari atas, dipusing supaya arah hadapan ke atas (matriks sama dengan `toMinimap`).
      const bawah = barisTanah(kam, tinggi);
      const separuh = Math.ceil((lebar / 2 / kam.k) * barisTanah(kam, 0).bahagi) + 2;
      const depan = Math.ceil(julat) + 2;
      const belakang = Math.ceil(-bawah.depan) + 2;
      const [aw, ah] = [separuh * 2 * HALUS, (depan + belakang) * HALUS];
      if (atas.width < aw || atas.height < ah) {
        atas.width = Math.max(atas.width, aw);
        atas.height = Math.max(atas.height, ah);
      }
      const pusat = { x: separuh * HALUS, y: depan * HALUS };
      lukisAtas.setTransform(1, 0, 0, 1, 0, 0);
      lukisAtas.fillStyle = WARNA_MINI.tanah;
      lukisAtas.fillRect(0, 0, aw, ah);
      const c = Math.cos(h) * HALUS;
      const s = Math.sin(h) * HALUS;
      lukisAtas.setTransform(-c, -s, s, -c, pusat.x + p.x * c - p.z * s, pusat.y + p.x * s + p.z * c);
      lukisAtas.drawImage(gambarBandar(), SEMPADAN.x, SEMPADAN.z, SEMPADAN.w, SEMPADAN.d);
      lukisAtas.setTransform(1, 0, 0, 1, 0, 0);
      lukisLaluan(
        lukisAtas,
        laluanSemasa().map((t) => {
          const q = toMinimap(t, p, h);
          return { x: pusat.x + q.x * HALUS, y: pusat.y + q.y * HALUS };
        }),
        ((kecil ? 4.5 : 6) / kam.k) * HALUS * (1 + 0.35 * condong),
      );

      // Setiap jalur skrin mengambil jalur tanahnya sendiri: semakin jauh, semakin banyak meter dimuatkan.
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      for (let sy = 0; sy < tinggi; sy += JALUR) {
        const a = barisTanah(kam, sy);
        const z = barisTanah(kam, sy + JALUR);
        const bahagi = (a.bahagi + z.bahagi) / 2;
        const w = (lebar / kam.k) * bahagi * HALUS;
        ctx.drawImage(
          atas,
          pusat.x - w / 2,
          pusat.y - a.depan * HALUS,
          w,
          (a.depan - z.depan) * HALUS,
          0,
          sy,
          lebar,
          JALUR,
        );
      }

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
        const t = tepi(q.x, q.z, ikon / 2 + 3);
        // Kedai dan stesen di luar peta tidak ditarik ke tepi; hanya tempat yang perlu dituju.
        if (!t.luar || wajib) tanda.push({ ...t, saiz: nama ? ikon : ikon * 0.72, nama, latar, warna });
      };
      for (const q of alamat) letak(q, undefined, "#ffc21a", "#151515", true);
      if (kaki) {
        const m = playerState.getMotor();
        // Di sebelah kenderaan, ikonnya hanya bersembunyi di belakang anak panah pemain.
        if (Math.hypot(m.x - p.x, m.z - p.z) > 8) letak(m, jenis, "#1f49b6", "#ffffff", true);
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
      // Pemandu tidak singgah di kedai tanpa turun; ikonnya hanya menutup jalan.
      if (kaki) for (const { jenis, position } of tempat) letak(position, IKON_TEMPAT[jenis], "#ffffff", "#151515");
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

      for (const remote of remoteView.current) {
        const t = tepi(remote.x, remote.z, 8);
        ctx.globalAlpha = remote.opacity;
        // Heading bertambah ke kiri, manakala sudut kanvas bertambah ke kanan.
        lukisKawan(ctx, t.x, t.y, h - remote.h, remoteColor(remote.id), kecil ? 0.62 : 0.8);
      }
      ctx.globalAlpha = 1;

      // Utara di tepi peta; arah −z ialah utara pada peta penuh.
      const u = tepi(p.x, p.z - 1000, kecil ? 9 : 11);
      ctx.font = `700 ${kecil ? 10 : 13}px "Barlow Semi Condensed", Arial, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#151515";
      ctx.strokeText(UTARA, u.x, u.y);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(UTARA, u.x, u.y);

      // Pemain: anak panah sentiasa ke atas.
      lukisPemain(ctx, kam.x, kam.y, 0, kecil ? 0.8 : 1);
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
