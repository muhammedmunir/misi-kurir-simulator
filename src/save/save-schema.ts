import { bacaTopi } from "@/bengkel/kedai-topi";
import { diketepikan, duniaDiPetak, kenderaanAsal } from "@/cabaran/asal";
import { type Career, dailyMissions } from "@/career/missions";
import type { WorldState } from "@/components/3d/PlayerController";
import { isLookCode } from "@/data/courier-look";
import { PACKET_TRANSITIONS } from "@/delivery/packet";
import { bacaRupa } from "@/kedai-rupa/barang-rupa";
import { zoneById } from "@/lib/delivery-system";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import type { DeliverySession } from "@/types/delivery";
import type { GameSettings, Manifest, Packet, PacketStatus, Player, Vehicle } from "@/types/game";

import { duniaSebenar } from "@/store/pentas";
import { MINUTES_PER_DAY, START_MINUTES } from "@/world/daytime";
import { NAMA_MUSIM } from "@/world/musim";

export const SAVE_VERSION = 1;

/** Subset of DeliverySession that is persisted. */
export type PersistedSession = Pick<
  DeliverySession,
  "phase" | "inbound" | "cargo" | "targets" | "manifest" | "tally" | "summary" | "completedAt" | "carry"
>;

export interface SaveV1 {
  version: 1;
  savedAt: number;
  /** Kali terakhir jam permainan bergerak; tiada dalam simpanan lama. */
  jamAkhir?: number;
  worldMinutes: number;
  career?: Career;
  player: Player;
  vehicles: Vehicle[];
  activeVehicleId?: string;
  settings: GameSettings;
  world: WorldState;
  session: PersistedSession;
}

export function buildSave(now: number): SaveV1 {
  const gameState = useGameStateStore.getState();
  const deliveryState = useDeliveryStore.getState();
  // Basikal lumba hanya dipinjam: permainan yang dimuat semula bermula dengan kenderaan asal di petaknya.
  const asal = kenderaanAsal();
  const pinjam = diketepikan();
  const world = pinjam?.dunia ?? (asal ? duniaDiPetak(asal) : duniaSebenar());
  const activeVehicleId = asal ?? gameState.activeVehicleId;

  const session: PersistedSession = {
    phase: deliveryState.session.phase,
    inbound: deliveryState.session.inbound,
    cargo: deliveryState.session.cargo,
    targets: deliveryState.session.targets,
    manifest: deliveryState.session.manifest,
    tally: deliveryState.session.tally,
    summary: deliveryState.session.summary,
    completedAt: deliveryState.session.completedAt,
    // Pelan 013: parsel di tangan kurier (medan tambahan; simpanan lama tanpanya = tangan kosong).
    carry: [...(deliveryState.session.carry ?? [])],
  };

  if (!gameState.player) {
    throw new Error("Tiada pemain untuk disimpan");
  }

  return {
    version: SAVE_VERSION,
    savedAt: now,
    ...(gameState.jamAkhir !== null && { jamAkhir: gameState.jamAkhir }),
    worldMinutes: pinjam?.worldMinutes ?? gameState.worldMinutes,
    career: gameState.career,
    player: gameState.player,
    vehicles: pinjam?.vehicles ?? gameState.vehicles,
    ...(activeVehicleId !== undefined && { activeVehicleId }),
    settings: pinjam?.settings ?? gameState.settings,
    world,
    session,
  };
}

function isFiniteNumber(n: unknown): n is number {
  return typeof n === "number" && Number.isFinite(n);
}

function isString(s: unknown): s is string {
  return typeof s === "string";
}

function isBoolean(b: unknown): b is boolean {
  return typeof b === "boolean";
}

function isObject(o: unknown): o is Record<string, unknown> {
  return typeof o === "object" && o !== null && !Array.isArray(o);
}

function isCareer(value: unknown): value is Career {
  if (!isObject(value) || !isFiniteNumber(value.day) || !Number.isSafeInteger(value.day) || value.day < 0) return false;
  if (!Array.isArray(value.missions)) return false;
  const expected = dailyMissions(value.day);
  return (
    value.missions.length === expected.length &&
    expected.every((template) => {
      const matches = (value.missions as unknown[]).filter((m) => isObject(m) && m.kind === template.kind);
      const mission = matches[0];
      return (
        matches.length === 1 &&
        isObject(mission) &&
        mission.target === template.target &&
        mission.rewardMoney === template.rewardMoney &&
        mission.rewardXp === template.rewardXp &&
        isFiniteNumber(mission.progress) &&
        Number.isInteger(mission.progress) &&
        mission.progress >= 0 &&
        mission.progress <= template.target
      );
    })
  );
}

function isArray<T>(a: unknown, check?: (item: unknown) => item is T): a is T[] {
  if (!Array.isArray(a)) return false;
  if (check) return a.every(check);
  return true;
}

function validatePacket(p: unknown): p is Packet {
  if (!isObject(p)) return false;
  if (!isString(p.id)) return false;
  const status = p.status;
  if (!isString(status)) return false;
  if (!Object.keys(PACKET_TRANSITIONS).includes(status as PacketStatus)) return false;
  if (p.pecah !== undefined && typeof p.pecah !== "boolean") return false;
  if (p.makanan !== undefined && !(isFiniteNumber(p.makanan) && p.makanan > 0 && p.makanan <= 20)) return false;
  if (p.khas !== undefined && !validateZoneId(p.khas)) return false;
  if (p.acara !== undefined && !(isString(p.acara) && Object.hasOwn(NAMA_MUSIM, p.acara))) return false;
  return p.codMissionCredited === undefined || typeof p.codMissionCredited === "boolean";
}

function validateZoneId(id: unknown): id is string {
  if (!isString(id)) return false;
  return !!zoneById(id);
}

function validatePhase(p: unknown): p is DeliverySession["phase"] {
  return isString(p) && ["idle", "loading", "delivering", "returning", "complete"].includes(p);
}

function validateManifest(m: unknown): m is Manifest | null {
  if (m === null) return true;
  if (!isObject(m)) return false;
  if (!isString(m.id)) return false;
  if (!isArray(m.packets, isString)) return false;
  if (!isString(m.status)) return false;
  if (!["open", "closed", "archived"].includes(m.status)) return false;
  if (m.status === "open") {
    // Every cargo item must be in manifest.packets
    // We check this at a higher level where we have access to cargo
  }
  return true;
}

function validateWorld(w: unknown): w is WorldState {
  if (!isObject(w)) return false;
  if (!isObject(w.pos) || !isFiniteNumber(w.pos.x) || !isFiniteNumber(w.pos.z)) return false;
  if (w.pos.x < -1000 || w.pos.x > 1000 || w.pos.z < -1000 || w.pos.z > 1000) return false;
  if (
    !isObject(w.motor) ||
    !isFiniteNumber(w.motor.x) ||
    !isFiniteNumber(w.motor.z) ||
    !isFiniteNumber(w.motor.heading)
  )
    return false;
  if (w.motor.x < -1000 || w.motor.x > 1000 || w.motor.z < -1000 || w.motor.z > 1000) return false;
  if (!isBoolean(w.onFoot)) return false;
  return true;
}

export function validateSave(raw: unknown): { ok: true; save: SaveV1 } | { ok: false; error: string } {
  if (!isObject(raw)) return { ok: false, error: "Simpanan bukan objek" };

  if (raw.version !== 1) return { ok: false, error: "Versi save tidak disokong" };
  if (!isFiniteNumber(raw.savedAt)) return { ok: false, error: "savedAt tidak sah" };

  if (
    !isObject(raw.player) ||
    !isString(raw.player.name) ||
    !isFiniteNumber(raw.player.money) ||
    raw.player.money < 0 ||
    !isFiniteNumber(raw.player.xp) ||
    raw.player.xp < 0
  ) {
    return { ok: false, error: "Data pemain tidak sah" };
  }

  if (!validateWorld(raw.world)) return { ok: false, error: "Data dunia tidak sah" };

  if (!isObject(raw.session)) return { ok: false, error: "Sesi tidak sah" };

  const session = raw.session as Record<string, unknown>;

  if (!validatePhase(session.phase)) return { ok: false, error: "Fasa tidak dikenali" };

  if (!isArray(session.inbound, validatePacket)) return { ok: false, error: "Inbound tidak sah" };
  if (!isArray(session.cargo, validatePacket)) return { ok: false, error: "Kargo tidak sah" };

  // Validate targets: every value must be a valid zone id
  if (!isObject(session.targets)) return { ok: false, error: "Targets tidak sah" };
  for (const v of Object.values(session.targets)) {
    if (!validateZoneId(v)) return { ok: false, error: "Sasaran zon tidak wujud" };
  }

  if (!validateManifest(session.manifest)) return { ok: false, error: "Manifest tidak sah" };

  // Cross-check: if manifest is open, every cargo packet must be in manifest.packets
  if (session.manifest && isObject(session.manifest) && session.manifest.status === "open") {
    const manifestPackets = new Set((session.manifest as Manifest).packets);
    for (const p of session.cargo as Packet[]) {
      if (!manifestPackets.has(p.id)) return { ok: false, error: "Kargo tiada dalam manifest terbuka" };
    }
  }

  if (
    !isObject(session.tally) ||
    !isFiniteNumber(session.tally.earned) ||
    session.tally.earned < 0 ||
    !isFiniteNumber(session.tally.xp) ||
    session.tally.xp < 0
  ) {
    return { ok: false, error: "Tally tidak sah" };
  }

  let carry: string[] | undefined;
  if (session.carry !== undefined) {
    if (!Array.isArray(session.carry)) return { ok: false, error: "Parsel di tangan tidak sah" };
    // Versi lama meninggalkan parsel yang sudah dipulangkan di tangan: buang id itu, bukan seluruh simpanan.
    const ids = new Set<unknown>((session.cargo as Packet[]).map((p) => p.id));
    carry = session.carry.filter((id) => ids.has(id));
  }

  if (!isArray(raw.vehicles)) return { ok: false, error: "Kenderaan tidak sah" };
  if (!isObject(raw.settings)) return { ok: false, error: "Tetapan tidak sah" };

  // Misi harian boleh dijana semula: bentuk rosak atau templat lama dibuang tanpa menolak seluruh simpanan.
  const career = isCareer(raw.career) ? raw.career : undefined;

  const worldMinutes = raw.worldMinutes === undefined ? START_MINUTES : raw.worldMinutes;
  if (!isFiniteNumber(worldMinutes) || worldMinutes < 0 || worldMinutes >= MINUTES_PER_DAY) {
    return { ok: false, error: "Masa permainan tidak sah" };
  }
  const rainMode = raw.settings.rainMode === undefined ? "auto" : raw.settings.rainMode;
  if (rainMode !== "auto" && rainMode !== "on" && rainMode !== "off") {
    return { ok: false, error: "Pilihan hujan tidak sah" };
  }
  const save = raw as unknown as SaveV1;
  const { look, topi: topiMentah, rupa: rupaMentah, ...player } = save.player;
  const topi = bacaTopi(topiMentah);
  const rupa = bacaRupa(rupaMentah);
  return {
    ok: true,
    save: {
      ...save,
      player: {
        ...player,
        ...(isLookCode(look) ? { look } : {}),
        ...(topi ? { topi } : {}),
        ...(rupa ? { rupa } : {}),
      },
      career,
      worldMinutes,
      ...(carry && { session: { ...save.session, carry } }),
      settings: { ...save.settings, rainMode },
    },
  };
}
