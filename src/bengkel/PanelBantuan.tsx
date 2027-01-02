import { mulaTolak } from "@/components/3d/player/tolak";
import { toggleMotor } from "@/components/3d/player/transition";
import { hausDalamBilik } from "@/lib/haus-online";
import { useEsc } from "@/lib/use-esc";
import { formatRinggit } from "@/lib/utils";
import { Rangka } from "@/malam/Rangka";
import { useTempat } from "@/malam/tempat";
import { useGameStateStore } from "@/store/gamestate";
import { modelOf } from "@/vehicles/catalog";
import type { ReactNode } from "react";
import {
  destinasiBantuan,
  jarakBantuan,
  kosPanggil,
  masalahKenderaan,
  mintaPetrol,
  panggilRaju,
  petrolDihantar,
  useRaju,
} from "./bantuan";
import "./bantuan.css";
import { bolehDorong } from "./rosak";
import { tamatTunda, useTunda } from "./tunda";

const harga = (kos: number) => (kos > 0 ? formatRinggit(kos) : "Percuma");

function Pilihan({
  tajuk,
  kos,
  utama,
  onClick,
  children,
}: { tajuk: string; kos: number; utama?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className={`wh-btn bantuan__pilih${utama ? " wh-btn--primary" : ""}`} onClick={onClick}>
      <b>{tajuk}</b>
      <span className="bantuan__harga">{harga(kos)}</span>
      <small>{children}</small>
    </button>
  );
}

/** Kenderaan mati di jalan: dorong sendiri, panggil Raju, atau teruskan perlahan-lahan. */
export function PanelBantuan() {
  const money = useGameStateStore((s) => s.player?.money ?? 0);
  const model = useGameStateStore((s) => modelOf(s.activeVehicleId));
  const masalah = masalahKenderaan();
  if (!model || !masalah) return null;
  const ke = destinasiBantuan(masalah);
  const petrol = masalah === "habis" ? petrolDihantar() : null;
  const jauh = Math.round(jarakBantuan(masalah) / 10) * 10;
  const elektrik = model.energy === "elektrik";
  const mula = (buat: () => unknown) => {
    useTempat.setState({ buka: null });
    buat();
  };
  return (
    <Rangka
      tajuk={masalah === "rosak" ? `${model.name} rosak` : elektrik ? "Bateri habis" : "Minyak habis"}
      anak={`Baki ${formatRinggit(money)}`}
    >
      <p className="wh-panel__note">
        {masalah === "rosak"
          ? "Keadaannya sudah 5% dan ia tidak boleh ditunggang. Bawa ke bengkel Raju untuk diservis."
          : "Pilih cara untuk mengisi semula. Parsel anda selamat di dalam kenderaan."}
      </p>
      {petrol ? (
        <Pilihan tajuk="Minta Raju hantar petrol" kos={petrol.kos} utama onClick={() => mintaPetrol()}>
          {hausDalamBilik()
            ? `${petrol.liter.toFixed(1)} liter diisi di sini.`
            : `${petrol.liter.toFixed(1)} liter diisi di sini, kira-kira 10 minit.`}
        </Pilihan>
      ) : (
        <Pilihan tajuk="Panggil Raju" kos={kosPanggil()} utama onClick={() => mula(() => panggilRaju(masalah))}>
          {`Raju menunda ${model.name}, anda dan parsel ke ${ke.nama}.`}
        </Pilihan>
      )}
      {bolehDorong(model.kind) && (
        <Pilihan
          tajuk="Dorong sendiri"
          kos={0}
          onClick={() =>
            mula(() => {
              if (mulaTolak()) useTempat.setState({ tuju: ke });
            })
          }
        >
          {`${ke.nama}, ${jauh} m dari sini. Ikut anak panah.`}
        </Pilihan>
      )}
      {masalah === "habis" && (
        <Pilihan tajuk="Tunggang perlahan" kos={0} onClick={() => mula(toggleMotor)}>
          Masih boleh bergerak, tetapi sangat perlahan.
        </Pilihan>
      )}
    </Rangka>
  );
}

/** Menutup perpindahan semasa Raju menunda atau menghantar petrol. */
export function TiraiRaju() {
  const tirai = useRaju((s) => s.tirai);
  if (!tirai) return null;
  return (
    <output className="tirai-pagi tirai-raju">
      <b>{tirai.tajuk}</b>
      <span>{tirai.anak}</span>
    </output>
  );
}

/** Teks dan butang langkau di atas adegan lori menunda. */
export function AdeganTunda() {
  const { jalur, tajuk, anak } = useTunda();
  useEsc(jalur && tamatTunda);
  if (!jalur) return null;
  return (
    <div className="adegan-tunda">
      <output>
        <b>{tajuk}</b>
        <span>{anak}</span>
      </output>
      <button type="button" className="wh-btn" onClick={tamatTunda}>
        Langkau
      </button>
    </div>
  );
}
