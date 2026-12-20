import { audioPreferences } from "@/audio/preferences";
import { careerForMinutes } from "@/career/missions";
import { flushVehicleDistance, restoreWorld } from "@/components/3d/PlayerController";
import { createSession } from "@/lib/delivery-system";
import { useOnlineWorld } from "@/lib/online-world";
import type { SaveBackend } from "@/save/backend";
import { migrate } from "@/save/migrate";
import { buildSave, validateSave } from "@/save/save-schema";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { migrateVehicles } from "@/vehicles/garage";

export async function saveNow(backend: SaveBackend, now: number): Promise<boolean> {
  if (useOnlineWorld.getState().active) return false;
  const gameState = useGameStateStore.getState();

  if (!gameState.player) {
    return false;
  }

  try {
    flushVehicleDistance();
    const save = buildSave(now);
    await backend.write(save);
    useDeliveryStore.getState().notify("Tersimpan", now);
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

export async function loadSaved(backend: SaveBackend): Promise<{ ok: true } | { ok: false; error: string }> {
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
  const garage = migrateVehicles(
    save.vehicles,
    typeof save.activeVehicleId === "string" ? save.activeVehicleId : undefined,
  );

  // 1. Restore player, vehicles, settings
  useGameStateStore.setState((state) => ({
    player: save.player,
    ...garage,
    settings: { ...save.settings, ...audioPreferences(), rainMode: state.rainModeOverride ?? save.settings.rainMode },
    worldMinutes: save.worldMinutes,
    career: save.career ?? careerForMinutes(save.worldMinutes),
    missionNotice: null,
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
      ...save.session,
      summary: savedSummary,
    },
  });

  // 3. Restore world state
  restoreWorld(save.world);

  return { ok: true };
}
