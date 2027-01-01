/**
 * Keadaan dan tenaga kenderaan di dalam bilik. Haus dikira di peranti dan dilaporkan sekali-sekala; servis dan isian
 * dipakai serta-merta di sini, kemudian nilai dan baki sebenar diambil daripada jawapan pelayan.
 */
import { hausDaripada, hausSah, pakaiHaus } from "@/bersama/haus";
import { type BayarHaus, type HausMessage, type ServerMessage, teksRalatKekal } from "@/online/protocol";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import type { Vehicle } from "@/types/game";
import { activeVehicleOf } from "@/vehicles/garage";
import { bolehHantarKekal, hantarHaus, useOnline } from "./online-client";
import { useOnlineWorld } from "./online-world";

const SELANG_LAPOR_MS = 60_000;
const TUNGGU_JAWAPAN_MS = 6_000;
/** Mengecas mengisi sedikit demi sedikit; jumlahnya dihantar sekali selepas pengecasan berhenti. */
const CAS_TENANG_MS = 900;

/** Bilik yang pelayannya menyimpan keadaan kenderaan. */
export const hausDalamBilik = (): boolean => {
  const { active, haus } = useOnlineWorld.getState();
  return active && haus;
};
/** Di luar bilik sentiasa boleh. Di dalam bilik, bayaran memerlukan sambungan. */
export const bolehBayarHaus = (): boolean => !hausDalamBilik() || bolehHantarKekal();

const kenderaan = (): Vehicle | undefined => {
  const { vehicles, activeVehicleId } = useGameStateStore.getState();
  return activeVehicleOf(vehicles, activeVehicleId);
};

let menunggu: { b: BayarHaus; selesai: (ok: boolean) => void } | undefined;
let mengecas: { sebelum: Vehicle; pemasa: number } | undefined;

function hantar(v: Vehicle, lain: Pick<HausMessage, "b" | "ke"> = {}): boolean {
  const [k, n] = hausDaripada(v);
  if (!hantarHaus({ t: "kekal", a: "haus", id: v.id, k, n, ...lain })) return false;
  if (!lain.b)
    useOnline.setState(({ profil }) => ({ profil: profil && { ...profil, haus: { ...profil.haus, [v.id]: [k, n] } } }));
  return true;
}

/** Haus sejak laporan terakhir. Dipanggil berkala dan sebelum meninggalkan bandar. */
export function laporHaus(): void {
  if (!hausDalamBilik()) return;
  if (mengecas) {
    tamatCas();
    return;
  }
  const v = kenderaan();
  if (!v || menunggu) return;
  const [k, n] = hausDaripada(v);
  const [k0, n0] = useOnline.getState().profil?.haus?.[v.id] ?? [100, 1];
  if (k0 - k >= 0.05 || n0 - n >= 0.001) hantar(v);
}

/** `sebelum` ialah kenderaan sebelum bayaran dipakai di peranti. Memulangkan keputusan pelayan. */
export function bayarHaus(b: BayarHaus, sebelum: Vehicle, ke?: number): Promise<boolean> {
  if (!hausDalamBilik()) return Promise.resolve(true);
  menunggu?.selesai(false);
  return new Promise((siap) => {
    const selesai = (ok: boolean) => {
      window.clearTimeout(pemasa);
      if (menunggu?.selesai === selesai) menunggu = undefined;
      siap(ok);
    };
    const pemasa = window.setTimeout(() => selesai(false), TUNGGU_JAWAPAN_MS);
    menunggu = { b, selesai };
    if (!hantar(sebelum, { b, ...(ke === undefined ? {} : { ke }) })) selesai(false);
  });
}

function tamatCas(): void {
  if (!mengecas) return;
  const { sebelum, pemasa } = mengecas;
  window.clearTimeout(pemasa);
  mengecas = undefined;
  const v = kenderaan();
  if (v?.id === sebelum.id) void bayarHaus("isi", sebelum, hausDaripada(v)[1]);
}

/** Satu detik pengecasan sudah dipakai di peranti. */
export function catatCas(sebelum: Vehicle): void {
  if (!hausDalamBilik()) return;
  if (mengecas) window.clearTimeout(mengecas.pemasa);
  mengecas = { sebelum: mengecas?.sebelum ?? sebelum, pemasa: window.setTimeout(tamatCas, CAS_TENANG_MS) };
}

export function terimaHaus({ id, b, money, nilai, e }: Extract<ServerMessage, { t: "haus" }>): void {
  useOnline.setState(({ wallet, profil }) => ({
    wallet: wallet && { ...wallet, money },
    profil: profil && { ...profil, haus: { ...profil.haus, [id]: nilai } },
  }));
  if (hausDalamBilik() && hausSah(nilai))
    useGameStateStore.setState(({ vehicles, player }) => ({
      player: player && { ...player, money },
      vehicles: vehicles.map((v) => (v.id === id ? pakaiHaus(v, nilai) : v)),
    }));
  if (e && hausDalamBilik()) useDeliveryStore.getState().notify(teksRalatKekal(e), Date.now());
  if (menunggu?.b === b) menunggu.selesai(!e);
}

/** Semasa di bandar: baki dompet akaun menjadi baki pemain, dan haus dilaporkan berkala. */
export function mulaHausOnline(): () => void {
  const samakan = (money: number | undefined) => {
    const { player, updatePlayer } = useGameStateStore.getState();
    if (money !== undefined && player && player.money !== money && !mengecas && !menunggu)
      updatePlayer(() => ({ money }));
  };
  samakan(useOnline.getState().wallet?.money);
  const berhenti = useOnline.subscribe((s, lama) => {
    if (s.wallet !== lama.wallet) samakan(s.wallet?.money);
  });
  const sorok = () => document.visibilityState === "hidden" && laporHaus();
  const selang = window.setInterval(laporHaus, SELANG_LAPOR_MS);
  document.addEventListener("visibilitychange", sorok);
  return () => {
    berhenti();
    window.clearInterval(selang);
    document.removeEventListener("visibilitychange", sorok);
    if (mengecas) window.clearTimeout(mengecas.pemasa);
    mengecas = undefined;
    menunggu?.selesai(false);
  };
}
