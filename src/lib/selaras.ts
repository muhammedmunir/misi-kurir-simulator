/** Selaraskan permainan solo dengan akaun pada pelayan. Gagal senyap: solo sentiasa boleh dimain tanpa internet. */
import type { LaporanSolo } from "@/bersama/akaun";
import { fullMode } from "@/dev/full-mode";
import { saveBackends } from "@/save/backend";
import { migrate } from "@/save/migrate";
import { saveNow } from "@/save/save-game";
import { validateSave } from "@/save/save-schema";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { type Jawapan, laporan, serap } from "./akaun-solo";
import { onlineEndpoint, onlineUrl } from "./online-client";
import { adaIdentiti, lupakanIdentiti, onlineIdentity } from "./online-identity";
import { useOnlineWorld } from "./online-world";

export const KUNCI_NAMA = "mks-online-nama";
const SELANG_MS = 120_000;

export function namaSamaran(): string {
  try {
    return localStorage.getItem(KUNCI_NAMA) ?? "";
  } catch {
    return "";
  }
}

async function hantar(solo: LaporanSolo): Promise<Jawapan | null> {
  const identiti = onlineIdentity();
  const response = await fetch(onlineEndpoint("/pemain/selaras"), {
    method: "POST",
    body: JSON.stringify({ ...identiti, nama: namaSamaran() || undefined, solo }),
    signal: AbortSignal.timeout(6_000),
  });
  if (response.status === 403) {
    // Rekod ini dipadam dari peranti lain. Akaun yang sekadar dipindahkan (`kunci-salah`) tidak dilupakan di sini.
    const { code } = ((await response.json().catch(() => null)) ?? {}) as { code?: unknown };
    // Pemain mungkin sudah log masuk ke akaun lain sementara jawapan ini ditunggu.
    if (code === "dipadam" && onlineIdentity().playerId === identiti.playerId) lupakanIdentiti();
  }
  if (!response.ok) return null;
  const { money, xp, vehicles } = (await response.json()) as Record<string, unknown>;
  return Number.isFinite(money) && Number.isFinite(xp) && Array.isArray(vehicles)
    ? { money: money as number, xp: xp as number, vehicles: vehicles.filter((v) => typeof v === "string") }
    : null;
}

const salasilahBagi = (akaun: { salasilah: string } | undefined) => akaun?.salasilah ?? crypto.randomUUID();

/** Permainan yang sedang dibuka: stor ialah kebenaran, dan simpanan ditulis selepasnya. */
async function selarasStor(): Promise<boolean> {
  const { player, vehicles } = useGameStateStore.getState();
  if (!player) return false;
  const solo = laporan(player, vehicles, salasilahBagi(player.akaun));
  const jawapan = await hantar(solo);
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
  const solo = laporan(player, vehicles, salasilahBagi(player.akaun));
  const jawapan = await hantar(solo);
  if (!jawapan || useGameStateStore.getState().player) return false;
  await saveBackends.current.write({ ...sah.save, ...serap(player, vehicles, solo, jawapan) });
  return true;
}

let berjalan: Promise<boolean> | undefined;

/** `false` apabila tiada apa yang diselaraskan. Pemain tanpa akaun tidak menghantar apa-apa kecuali `cipta`. */
export function selaraskan(cipta = false): Promise<boolean> {
  if (fullMode || !onlineUrl() || useOnlineWorld.getState().active || !(cipta || adaIdentiti()))
    return Promise.resolve(false);
  berjalan ??= (useGameStateStore.getState().player ? selarasStor() : selarasSimpanan())
    .catch(() => false)
    .finally(() => {
      berjalan = undefined;
    });
  return berjalan;
}

/** Semasa bermain solo: sekali apabila dibuka, kemudian hanya selepas ada penghantaran atau pembelian baharu. */
export function mulaSelaras(): () => void {
  let terakhir = "";
  const tanda = () => {
    const { player, vehicleSaveRevision } = useGameStateStore.getState();
    return `${player?.id}:${player?.successfulDeliveries}:${vehicleSaveRevision}`;
  };
  const semak = async () => {
    const kini = tanda();
    if (kini !== terakhir && (await selaraskan())) terakhir = kini;
  };
  const sorok = () => {
    if (document.visibilityState === "hidden") void semak();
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
