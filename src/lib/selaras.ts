/** Selaraskan permainan solo dengan akaun pada pelayan. Gagal senyap: solo sentiasa boleh dimain tanpa internet. */
import type { LaporanSolo } from "@/bersama/akaun";
import type { Haus } from "@/bersama/haus";
import { fullMode } from "@/dev/full-mode";
import { saveBackends } from "@/save/backend";
import { migrate } from "@/save/migrate";
import { saveNow } from "@/save/save-game";
import { type SaveV1, buildSave, validateSave } from "@/save/save-schema";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { usePentas } from "@/store/pentas";
import type { Player, Vehicle } from "@/types/game";
import { type Jawapan, laporan, serap } from "./akaun-solo";
import { awanAktif, bacaJejak, simpananUntukAkaun, tandaKemajuan, tulisJejak, useAwan } from "./awan";
import { onlineEndpoint, onlineUrl } from "./online-client";
import { adaIdentiti, lupakanIdentiti, onlineIdentity, terpautGoogle } from "./online-identity";
import { useOnlineWorld } from "./online-world";

export const KUNCI_NAMA = "mks-online-nama";
const SELANG_MS = 120_000;
const LAMA_SOROK_MS = 60_000;

export function namaSamaran(): string {
  try {
    return localStorage.getItem(KUNCI_NAMA) ?? "";
  } catch {
    return "";
  }
}

/** Pelayar menolak permintaan `keepalive` melebihi 64 KB. */
const KEEPALIVE_MAKS = 60_000;

async function hantar(solo: LaporanSolo, save: () => SaveV1): Promise<Jawapan | null> {
  const identiti = onlineIdentity();
  const awan = awanAktif() ? simpananUntukAkaun(save(), solo.salasilah) : undefined;
  const badan = JSON.stringify({ ...identiti, nama: namaSamaran() || undefined, solo, ...awan });
  const response = await fetch(onlineEndpoint("/pemain/selaras"), {
    method: "POST",
    body: badan,
    // Halaman yang sedang ditutup masih boleh menghabiskan penghantaran ini.
    keepalive: document.visibilityState === "hidden" && badan.length < KEEPALIVE_MAKS,
    signal: AbortSignal.timeout(6_000),
  });
  if (response.status === 403) {
    // Rekod ini dipadam dari peranti lain. Akaun yang sekadar dipindahkan (`kunci-salah`) tidak dilupakan di sini.
    const { code } = ((await response.json().catch(() => null)) ?? {}) as { code?: unknown };
    // Pemain mungkin sudah log masuk ke akaun lain sementara jawapan ini ditunggu.
    if (onlineIdentity().playerId === identiti.playerId) {
      if (code === "dipadam") lupakanIdentiti();
      else if (terpautGoogle()) useAwan.setState({ sebab: "keluar" });
    }
  }
  if (response.status === 409) {
    // Peranti lain sudah menyambung permainan ini. Pemain memilih di menu; sehingga itu tiada apa-apa dihantar.
    useAwan.setState({ tertunda: true });
    if (useGameStateStore.getState().player && !usePentas.getState().aktif)
      useDeliveryStore
        .getState()
        .notify("Akaun Google anda ada permainan yang lain. Buka Menu untuk memilih yang mana disimpan", Date.now());
  }
  if (!response.ok) return null;
  const { money, xp, vehicles, rev, haus, hausRev } = (await response.json()) as Record<string, unknown>;
  // `rev` yang lebih lama daripada jejak ialah jawapan lewat; pemain sudah membuka permainan lain.
  if (
    awan &&
    typeof rev === "number" &&
    rev > (bacaJejak()?.rev ?? 0) &&
    onlineIdentity().playerId === identiti.playerId
  )
    tulisJejak({ rev, tanda: tandaKemajuan(awan.simpanan), masa: Date.now() });
  return Number.isFinite(money) && Number.isFinite(xp) && Array.isArray(vehicles)
    ? {
        money: money as number,
        xp: xp as number,
        vehicles: vehicles.filter((v) => typeof v === "string"),
        ...(haus && typeof haus === "object" && typeof hausRev === "number" ? { haus: haus as Haus, hausRev } : {}),
      }
    : null;
}

/** Akaun lain yang dilog masuk selepas permainan bermula tidak pernah dikosongkan. */
function laporanAkaun(player: Player, vehicles: readonly Vehicle[]): LaporanSolo {
  const { salasilah = crypto.randomUUID(), ganti } = player.akaun ?? {};
  const solo = laporan(player, vehicles, salasilah);
  return ganti && ganti === onlineIdentity().playerId ? { ...solo, ganti: true } : solo;
}

/** Pemain mengesahkan "Ganti dan mula": wang, tahap dan kenderaan akaun semasa turut bermula semula. */
export function gantiAkaun(): void {
  if (!adaIdentiti()) return;
  const { playerId } = onlineIdentity();
  useGameStateStore
    .getState()
    .updatePlayer(() => ({ akaun: { salasilah: crypto.randomUUID(), wang: 0, xp: 0, ganti: playerId } }));
}

/** Permainan yang sedang dibuka: stor ialah kebenaran, dan simpanan ditulis selepasnya. */
async function selarasStor(): Promise<boolean> {
  const { player, vehicles } = useGameStateStore.getState();
  if (!player) return false;
  const solo = laporanAkaun(player, vehicles);
  const jawapan = await hantar(solo, () => buildSave(Date.now()));
  const kini = useGameStateStore.getState();
  // Bandar online meminjam stor yang sama. Pelayan sudah merekodkan laporan ini, jadi penyelarasan seterusnya memadai.
  if (!jawapan || useOnlineWorld.getState().active || kini.player?.id !== player.id) return false;
  // Simpanan tab lain dimuat semasa menunggu: jawapan ini dikira daripada keadaan lama.
  if (kini.player.akaun !== player.akaun) return false;
  useGameStateStore.setState(serap(kini.player, kini.vehicles, solo, jawapan));
  await saveNow(saveBackends.current, Date.now(), true);
  if (Math.abs(jawapan.money - solo.wang) >= 0.005)
    useDeliveryStore.getState().notify("Akaun diselaraskan dengan online", Date.now());
  return true;
}

/** Di menu, permainan solo mungkin belum dimuat; simpanan dikemas kini terus. */
async function selarasSimpanan(): Promise<boolean> {
  const migrated = migrate(await saveBackends.current.read());
  const sah = migrated.ok ? validateSave(migrated.data) : migrated;
  if (!sah.ok) return false;
  const { player, vehicles } = sah.save;
  const solo = laporanAkaun(player, vehicles);
  const jawapan = await hantar(solo, () => sah.save);
  if (!jawapan || useGameStateStore.getState().player) return false;
  await saveBackends.current.write({ ...sah.save, ...serap(player, vehicles, solo, jawapan) });
  return true;
}

let berjalan: Promise<boolean> | undefined;

/** `false` apabila tiada apa yang diselaraskan. Pemain tanpa akaun tidak menghantar apa-apa kecuali `cipta`. */
export function selaraskan(cipta = false): Promise<boolean> {
  if (fullMode || !onlineUrl() || useOnlineWorld.getState().active || !(cipta || adaIdentiti()))
    return Promise.resolve(false);
  if (awanAktif() && useAwan.getState().tertunda) return Promise.resolve(false);
  berjalan ??= (useGameStateStore.getState().player ? selarasStor() : selarasSimpanan())
    .catch(() => false)
    .finally(() => {
      berjalan = undefined;
    });
  return berjalan;
}

export const tungguSelaras = (): Promise<unknown> => berjalan ?? Promise.resolve();

/**
 * Semasa bermain solo: sekali apabila dibuka, kemudian hanya selepas ada penghantaran atau pembelian baharu. Simpanan
 * Google merangkumi hari dan kedudukan juga, jadi ia dihantar selagi jam permainan bergerak.
 */
export function mulaSelaras(): () => void {
  let terakhir = "";
  const tanda = () => {
    const { player, vehicleSaveRevision, worldMinutes } = useGameStateStore.getState();
    const jam = awanAktif() ? Math.floor(worldMinutes) : "";
    return `${player?.id}:${player?.successfulDeliveries}:${vehicleSaveRevision}:${jam}`;
  };
  const semak = async () => {
    const kini = tanda();
    if (kini !== terakhir && (await selaraskan())) terakhir = kini;
  };
  let disorok = 0;
  const sorok = () => {
    if (document.visibilityState === "hidden") {
      disorok = Date.now();
      void semak();
    } else if (awanAktif() && Date.now() - disorok > LAMA_SOROK_MS) {
      // Permainan mungkin sudah disambung di peranti lain sementara tab ini terbuka di belakang.
      void selaraskan();
    }
  };
  void semak();
  const selang = window.setInterval(semak, SELANG_MS);
  document.addEventListener("visibilitychange", sorok);
  return () => {
    window.clearInterval(selang);
    document.removeEventListener("visibilitychange", sorok);
    void semak();
  };
}
