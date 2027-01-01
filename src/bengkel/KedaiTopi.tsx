import { HEX_TOPI, HEX_VISOR, aksenTopi } from "@/components/3d/cat-topi";
import { type JenisTopi, jenisTopi } from "@/components/3d/jenis-topi";
import { idKlienGoogle } from "@/lib/akaun-google";
import { formatRinggit } from "@/lib/utils";
import { CORAK_TOPI, type GayaTopi, VISOR_TOPI, WARNA_TOPI, gayaTopiDari, kodTopi } from "@/online/gaya-topi";
import { adaHadiahPenyokong } from "@/sokong/penyokong";
import { useGameStateStore } from "@/store/gamestate";
import { type CSSProperties, useEffect, useId, useState } from "react";
import { cubaTopi } from "./cuba-topi";
import {
  BAHAGIAN_TOPI,
  type BahagianTopi,
  type Barang,
  KEDAI_TOPI,
  kosTopi,
  kunciAcara,
  kunciAkaun,
  kunciPenyokong,
  kunciTopi,
  sudahMilik,
} from "./kedai-topi";
import "./kedai-topi.css";

const JENIS: Record<JenisTopi, string> = { basikal: "Basikal", terbuka: "Muka terbuka", penuh: "Muka penuh" };
const PILIHAN = { warna: WARNA_TOPI, corak: CORAK_TOPI, visor: VISOR_TOPI };
const TAJUK: Record<BahagianTopi, string> = { warna: "Warna", corak: "Corak", visor: "Visor" };
const ASAL: Record<JenisTopi, string> = { basikal: "#ebe7dc", terbuka: "#e0a312", penuh: "#b9bfc3" };

/** Kedai topi: gaya yang dipilih terus dipakai oleh kurier di hadapan kamera, dan hanya dibayar apabila dibeli. */
export function KedaiTopi({ money, beritahu }: { money: number; beritahu: (mesej: string) => void }) {
  const id = useId();
  const topi = useGameStateStore((s) => s.player?.topi);
  const level = useGameStateStore((s) => s.player?.level ?? 1);
  const aktif = useGameStateStore((s) => s.activeVehicleId);
  const dipakai = gayaTopiDari(topi?.gaya);
  const [gaya, setGaya] = useState<GayaTopi>(dipakai);
  const [jenis, setJenis] = useState<JenisTopi>(jenisTopi(aktif) ?? "terbuka");
  const kod = kodTopi(gaya);
  useEffect(() => {
    cubaTopi.gaya = kod;
    cubaTopi.jenis = jenis;
  }, [kod, jenis]);
  useEffect(
    () => () => {
      cubaTopi.gaya = null;
    },
    [],
  );
  const { harga } = kosTopi(topi, gaya);
  const kunci = kunciTopi(level, gaya);
  const acara = kunciAcara(topi, gaya);
  const penyokong = kunciPenyokong(topi, gaya);
  const akaun = kunciAkaun(topi, gaya);
  const [adaPenyokong] = useState(adaHadiahPenyokong);
  const sama = kod === kodTopi(dipakai);
  const cat = gaya.warna === "asal" ? ASAL[jenis] : HEX_TOPI[gaya.warna];
  const contoh = (b: BahagianTopi, nilai: string): CSSProperties =>
    b === "warna"
      ? { background: nilai === "asal" ? ASAL[jenis] : HEX_TOPI[nilai as keyof typeof HEX_TOPI] }
      : b === "visor"
        ? { background: HEX_VISOR[nilai as GayaTopi["visor"]].warna }
        : ({ "--cat": cat, "--aksen": aksenTopi(cat, nilai as GayaTopi["corak"]) } as CSSProperties);

  return (
    <div className="kedai-topi">
      <fieldset className="kedai-topi__jenis" aria-labelledby={`${id}-jenis`}>
        <legend id={`${id}-jenis`}>Tengok pada topi</legend>
        <div className="kedai-topi__baris">
          {(Object.keys(JENIS) as JenisTopi[]).map((j) => (
            <label key={j} className="kedai-topi__pilih">
              <input type="radio" name={`${id}-jenis`} checked={j === jenis} onChange={() => setJenis(j)} />
              <span>{JENIS[j]}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {BAHAGIAN_TOPI.map((b) => (
        <fieldset key={b} aria-labelledby={`${id}-${b}`}>
          <legend id={`${id}-${b}`}>
            {TAJUK[b]}
            {b === "visor" && jenis === "basikal" && <span className="wh-row__meta"> · topi basikal tiada visor</span>}
          </legend>
          <div className="kedai-topi__baris">
            {PILIHAN[b].map((nilai) => {
              const barang = (KEDAI_TOPI[b] as Record<string, Barang>)[nilai];
              const milik = sudahMilik(topi, b, nilai);
              if (barang.penyokong && !milik && !adaPenyokong) return null;
              if (barang.akaun && !milik && !idKlienGoogle()) return null;
              return (
                <label key={nilai} className="kedai-topi__pilih">
                  <input
                    type="radio"
                    name={`${id}-${b}`}
                    checked={gaya[b] === nilai}
                    onChange={() => setGaya({ ...gaya, [b]: nilai })}
                  />
                  <span
                    aria-hidden="true"
                    className="kedai-topi__contoh"
                    data-corak={b === "corak" ? nilai : undefined}
                    style={contoh(b, nilai)}
                  />
                  <span className="kedai-topi__nama">
                    {barang.nama}
                    <span className="wh-row__meta">
                      {barang.level
                        ? `Lv.${barang.level}`
                        : barang.acara
                          ? milik
                            ? "Dimiliki"
                            : `Acara ${barang.acara}`
                          : barang.penyokong && !milik
                            ? "Untuk penyokong"
                            : barang.akaun && !milik
                              ? "Hadiah simpan dengan Google"
                              : barang.harga === 0 && !barang.penyokong && !barang.akaun
                                ? "Percuma"
                                : milik
                                  ? "Dimiliki"
                                  : formatRinggit(barang.harga)}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
      ))}
      <div className="kedai-topi__bayar">
        {money < harga && <p className="wh-panel__note">Kurang {formatRinggit(harga - money)}</p>}
        <button
          type="button"
          className="wh-btn wh-btn--primary wh-btn--wide"
          disabled={sama || kunci !== null || acara !== null || penyokong || akaun || money < harga}
          onClick={() => {
            if (useGameStateStore.getState().pakaiTopi(gaya))
              beritahu(harga ? "Topi baharu dibeli dan dipakai" : "Topi ditukar");
          }}
        >
          {sama
            ? "Sedang dipakai"
            : kunci
              ? `Perlu Lv.${kunci}`
              : acara
                ? `Tamatkan acara ${acara} dahulu`
                : penyokong
                  ? "Buka Sokong di menu utama"
                  : akaun
                    ? "Simpan dengan Google di Profil dahulu"
                    : harga
                      ? `Beli dan pakai · ${formatRinggit(harga)}`
                      : "Pakai"}
        </button>
      </div>
    </div>
  );
}
