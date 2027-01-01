import { audioPreferences } from "@/audio/preferences";
import { ingatTopi } from "@/bengkel/kedai-topi";
import { grades, rank } from "@/career/ranks";
import { restoreCareer } from "@/career/restore";
import { kosLevel, tukarLengkung } from "@/career/tahap";
import { flushVehicleDistance, restoreWorld } from "@/components/3d/PlayerController";
import { createSession, zoneById } from "@/lib/delivery-system";
import { mintaStoranKekal } from "@/lib/ingat-simpan";
import { useOnlineWorld } from "@/lib/online-world";
import { KOD_ASAL } from "@/online/gaya-topi";
import type { SaveBackend } from "@/save/backend";
import { migrate } from "@/save/migrate";
import { buildSave, validateSave } from "@/save/save-schema";
import { TAB_LAIN, ambilSimpanan, diambilTabLain, ingatTanda, tandaTab } from "@/save/tab";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { usePentas } from "@/store/pentas";
import { bacaPaparan } from "@/store/settings";
import type { Packet } from "@/types/game";
import { migrateVehicles } from "@/vehicles/garage";

/** Alamat dan premis disimpan sebagai teks. Tulis semula daripada zonnya supaya simpanan mengikut bahasa yang dipilih. */
export function namakanSemula<S extends { inbound: Packet[]; cargo: Packet[]; targets: Record<string, string> }>(
  session: S,
): S {
  const namakan = (p: Packet): Packet => {
    const zon = zoneById(session.targets?.[p.id] ?? "");
    if (!zon) return p;
    return {
      ...p,
      receiverAddress: zon.name,
      // Parsel pukal dan palet diterima oleh premis; nama orang kekal.
      receiverName: p.receiverName === p.receiverAddress ? zon.name : p.receiverName,
    };
  };
  return { ...session, inbound: session.inbound.map(namakan), cargo: session.cargo.map(namakan) };
}

let diminta = false;
/** Selepas permainan pertama ditulis, minta pelayar tidak membuangnya apabila storan peranti penuh. */
function mintaSekali() {
  if (diminta) return;
  diminta = true;
  void mintaStoranKekal();
}

/** `senyap`: simpanan automatik hanya bersuara apabila gagal, supaya mesej permainan tidak tertimpa. */
export async function saveNow(backend: SaveBackend, now: number, senyap = false): Promise<boolean> {
  if (useOnlineWorld.getState().active) return false;
  const gameState = useGameStateStore.getState();

  if (!gameState.player) {
    return false;
  }

  if (diambilTabLain()) {
    useDeliveryStore.getState().notify(TAB_LAIN, now);
    return false;
  }

  try {
    flushVehicleDistance();
    const save = buildSave(now);
    // Tab lain yang membuka menu sebelum simpanan ini memegang keadaan lama; tanda baharu memaksanya memuat semula.
    // Simpanan dari menu tidak menukar tanda, supaya ia tidak menyekat tab yang sedang bermain.
    if (!usePentas.getState().aktif) ambilSimpanan();
    await backend.write(save);
    mintaSekali();
    if (!senyap) useDeliveryStore.getState().notify("Tersimpan", now);
    return true;
  } catch {
    useDeliveryStore.getState().notify("Gagal menyimpan", now);
    return false;
  }
}

export type SaveInspection = { kind: "tiada" } | { kind: "ok"; name: string } | { kind: "rosak" } | { kind: "ralat" };

/** Semak keadaan simpanan sebelum permainan baharu bermula supaya UI boleh bertanya
 *  dan bukan menindih senyap-senyap. Tidak melempar: ralat bacaan dikembalikan sebagai
 *  { kind: "ralat" } supaya pemanggil boleh membezakannya daripada simpanan rosak. */
export async function inspectSave(backend: SaveBackend): Promise<SaveInspection> {
  let raw: unknown;
  try {
    raw = await backend.read();
  } catch {
    return { kind: "ralat" };
  }
  if (raw === null || raw === undefined) return { kind: "tiada" };
  const migrated = migrate(raw);
  if (!migrated.ok) return { kind: "rosak" };
  const validated = validateSave(migrated.data);
  if (!validated.ok) return { kind: "rosak" };
  return { kind: "ok", name: validated.save.player.name };
}

/** Ringkasan simpanan untuk butang Teruskan; null apabila simpanan tidak boleh dibaca. */
export function saveSummary(raw: unknown) {
  const migrated = migrate(raw);
  const validated = migrated.ok ? validateSave(migrated.data) : migrated;
  if (!validated.ok) return null;
  const { player, worldMinutes, activeVehicleId, career } = validated.save;
  return { player, worldMinutes, activeVehicleId, day: career?.day ?? 0 };
}

export async function loadSaved(backend: SaveBackend): Promise<{ ok: true } | { ok: false; error: string }> {
  const tanda = tandaTab();
  let raw: unknown;
  try {
    raw = await backend.read();
  } catch {
    return { ok: false, error: "Gagal membaca simpanan" };
  }

  if (raw === null || raw === undefined) {
    return { ok: false, error: "Tiada simpanan" };
  }

  const migrated = migrate(raw);
  if (!migrated.ok) {
    return { ok: false, error: `Simpanan rosak: ${migrated.error}` };
  }

  const validated = validateSave(migrated.data);
  if (!validated.ok) {
    return { ok: false, error: `Simpanan rosak: ${validated.error}` };
  }

  const save = validated.save;
  let player = { ...save.player };
  if (!Number.isSafeInteger(player.level) || player.level < 1) player.level = 1;
  if (!Number.isFinite(player.reputation))
    player.reputation = grades[rank({ level: player.level, reputation: 100 })].rep;
  if (!Number.isFinite(player.xpToNext) || player.xpToNext < 1) {
    player.xpToNext = kosLevel(player.level);
  }
  player = tukarLengkung(player);
  const garage = migrateVehicles(
    save.vehicles,
    typeof save.activeVehicleId === "string" ? save.activeVehicleId : undefined,
  );

  ingatTopi(player.topi?.gaya ?? KOD_ASAL);

  // 1. Restore player, vehicles, settings. Cuaca mengikut jam permainan; pilihan hujan dalam simpanan lama diabaikan.
  useGameStateStore.setState((state) => ({
    player,
    ...garage,
    settings: { ...save.settings, ...audioPreferences(), ...bacaPaparan(), rainMode: state.rainModeOverride ?? "auto" },
    worldMinutes: save.worldMinutes,
    career: restoreCareer(save.career, save.worldMinutes, player.successfulDeliveries),
    missionNotice: null,
    // Simpanan lama tidak mencatat bila jam berhenti; ia ditulis semasa jam masih berjalan.
    jamAkhir: save.jamAkhir ?? save.savedAt,
    isNewGame: false,
  }));

  // 2. Restore delivery session
  const baseSession = createSession();
  // Normalkan medan ringkasan yang belum wujud dalam simpanan lama.
  const savedSummary = save.session.summary
    ? {
        ...save.session.summary,
        codCollected: save.session.summary.codCollected ?? 0,
        refused: save.session.summary.refused ?? 0,
      }
    : save.session.summary;
  useDeliveryStore.setState({
    session: {
      ...baseSession,
      ...namakanSemula(save.session),
      summary: savedSummary,
    },
  });

  // 3. Restore world state
  restoreWorld(save.world);
  ingatTanda(tanda);

  return { ok: true };
}
