import type { GameSettings } from "@/types/game";
const key = "mks.audio.v1";
const levels = ["masterVolume", "musicVolume", "sfxVolume", "ambientVolume"] as const;
export function audioPreferences() {
  const out: Partial<GameSettings> = {};
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? "{}");
    for (const k of levels) {
      if (Number.isFinite(value[k])) out[k] = Math.max(0, Math.min(1, value[k]));
    }
    if (typeof value.soundEnabled === "boolean") out.soundEnabled = value.soundEnabled;
  } catch {
    /* Simpanan pelayar mungkin disekat. */
  }
  return out;
}
export function rememberAudio(settings: GameSettings) {
  try {
    localStorage.setItem(key, JSON.stringify(settings, ["soundEnabled", ...levels]));
  } catch {
    /* Tetapan kekal dalam sesi semasa. */
  }
}
