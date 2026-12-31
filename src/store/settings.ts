/** Tetapan paparan milik peranti: kekal merentas permainan baharu dan simpanan. */
import { audioPreferences } from "@/audio/preferences";
import type { GameSettings } from "@/types/game";

const KUNCI = "mks.paparan.v1";
const MEDAN = [
  "graphicsPreset",
  "bloom",
  "tepiLicin",
  "anakPanah",
  "getaran",
  "fontScale",
  "colorblindMode",
  "highContrast",
  "reducedMotion",
] as const;
type Paparan = Pick<GameSettings, (typeof MEDAN)[number]>;

export function bacaPaparan(): Partial<Paparan> {
  try {
    const v = JSON.parse(localStorage.getItem(KUNCI) ?? "{}");
    const out: Partial<Paparan> = {};
    if (["low", "medium", "high"].includes(v.graphicsPreset)) out.graphicsPreset = v.graphicsPreset;
    if (["auto", "sentiasa", "tutup"].includes(v.anakPanah)) out.anakPanah = v.anakPanah;
    if ([1, 1.25, 1.5].includes(v.fontScale)) out.fontScale = v.fontScale;
    for (const k of ["bloom", "tepiLicin", "getaran", "colorblindMode", "highContrast", "reducedMotion"] as const)
      if (typeof v[k] === "boolean") out[k] = v[k];
    return out;
  } catch {
    return {};
  }
}

/** Hanya pilihan yang dibuat pemain disimpan, supaya nilai lalai masa depan masih sampai kepada mereka. */
export function ingatPaparan(kunci: keyof GameSettings, nilai: unknown): void {
  if (!(MEDAN as readonly string[]).includes(kunci)) return;
  try {
    localStorage.setItem(KUNCI, JSON.stringify({ ...bacaPaparan(), [kunci]: nilai }));
  } catch {
    // Storan disekat: tetapan kekal untuk sesi ini.
  }
}

export function createSettings(): GameSettings {
  return {
    rainMode: "auto",
    soundEnabled: true,
    masterVolume: 0.8,
    musicVolume: 0.7,
    sfxVolume: 0.8,
    ambientVolume: 0.5,
    ...audioPreferences(),
    graphicsPreset: "medium",
    shadowQuality: "medium",
    textureQuality: "medium",
    drawDistance: 200,
    trafficDensity: 0.5,
    fontScale: 1,
    colorblindMode: false,
    highContrast: false,
    reducedMotion: false,
    telemetryEnabled: true,
    ...bacaPaparan(),
  };
}
