/**
 * Pelan 040 — keadaan borang maklum balas.
 *
 * Senarai entri disimpan dalam stor "feedback" (IndexedDB). Store ini hanya
 * memegang salinan untuk paparan dan eksport. Entri baharu turut dihantar ke
 * pelayan apabila binaan ini mempunyai VITE_ONLINE_URL.
 */
import { create } from "zustand";
import { version } from "../../package.json";
import { feedbackBackend } from "./backend";
import { adaPelayanMaklum, hantarMaklum } from "./hantar";
import { type FeedbackSummary, summarize } from "./summary";
import type { FeedbackDraft, FeedbackEntry } from "./types";
import { buildEntry } from "./validate";

/** Versi aplikasi yang dibawa setiap maklum balas, supaya pemilik boleh tahu
 *  maklum balas itu datang daripada binaan yang mana. */
export const APP_VERSION = version;

/** Bilangan entri terbaharu yang dieksport. Lebih daripada ini diabaikan. */
export const EXPORT_LIMIT = 2000;

interface FeedbackState {
  entries: FeedbackEntry[];
  loaded: boolean;
  /** Baca semua entri dari stor. Dipanggil sekali bila borang dibuka. */
  load: () => Promise<void>;
  /** Hantar satu maklum balas. Gagal jika peraturan tidak lulus atau stor menolak.
   *  Sentiasa Promise supaya pemanggil boleh menunggu tulisan IndexedDB selesai. */
  /** `context.scene`/`context.now` untuk ujian; `gameMinutes`/`deliveries`
   *  datang daripada keadaan permainan dan disimpan bersama entri. */
  submit: (
    draft: FeedbackDraft,
    context?: { scene?: string; now?: number; gameMinutes?: number | null; deliveries?: number | null },
  ) => Promise<{ ok: true; dihantar?: boolean } | { ok: false; error: string }>;
  /** JSON untuk dimuat turun oleh pemain. */
  exportJson: () => string;
  /** Kosongkan senarai tempatan dan stor (untuk ujian dan butang "Padam semua"). */
  reset: () => Promise<void>;
}

async function cubaHantar(
  entry: FeedbackEntry,
  set: (kemas: (state: FeedbackState) => Partial<FeedbackState>) => void,
): Promise<boolean> {
  if (!(await hantarMaklum(entry))) return false;
  const siap: FeedbackEntry = { ...entry, status: "dihantar" };
  set((state) => ({ entries: state.entries.map((e) => (e.id === siap.id ? siap : e)) }));
  // Jika tanda ini gagal ditulis, entri dihantar semula kemudian; pelayan mengabaikan id yang sama.
  await feedbackBackend.write(siap).catch(() => {});
  return true;
}

export const useFeedbackStore = create<FeedbackState>((set, get) => ({
  entries: [],
  loaded: false,

  load: async () => {
    try {
      const entries = await feedbackBackend.readAll();
      set({ entries, loaded: true });
      // Cubaan semula bagi entri yang gagal dihantar semasa tiada sambungan.
      if (adaPelayanMaklum())
        for (const entry of entries) if (entry.status === "menunggu") await cubaHantar(entry, set);
    } catch {
      // Stor tidak tersedia (contoh: mod privasi). Borang masih boleh dibuka;
      // hantar akan gagal dengan mesej yang jelas.
      set({ loaded: true });
    }
  },

  submit: async (draft, context = {}) => {
    const built = buildEntry(draft, {
      appVersion: APP_VERSION,
      scene: context.scene ?? "menu",
      now: context.now ?? Date.now(),
    });
    if (!built.ok) return { ok: false, error: built.error };

    const entry: FeedbackEntry = adaPelayanMaklum() ? { ...built.entry, status: "menunggu" } : built.entry;
    // Tulis dahulu; senarai tempatan hanya berubah jika stor menerima.
    try {
      await feedbackBackend.write(entry);
    } catch {
      return { ok: false, error: "Tidak boleh menyimpan maklum balas pada peranti ini." };
    }
    set((state) => ({ entries: [...state.entries, entry] }));
    if (!entry.status) return { ok: true };
    return { ok: true, dihantar: await cubaHantar(entry, set) };
  },

  exportJson: () => {
    const entries = get().entries.slice(-EXPORT_LIMIT);
    return JSON.stringify({ appVersion: APP_VERSION, exportedAt: new Date().toISOString(), entries }, null, 2);
  },

  reset: async () => {
    try {
      await feedbackBackend.clear();
    } catch {
      // Stor tidak tersedia — kosongkan senarai tempatan sahaja.
    }
    set({ entries: [] });
  },
}));

export type { FeedbackSummary };
export { summarize };
