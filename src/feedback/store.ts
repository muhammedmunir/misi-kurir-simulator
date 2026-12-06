/**
 * Pelan 040 — keadaan borang maklum balas.
 *
 * Senarai entri disimpan dalam stor "feedback" (IndexedDB). Store ini hanya
 * memegang salinan untuk paparan dan eksport; tiada data dihantar ke luar.
 */
import { create } from "zustand";
import { feedbackBackend } from "./backend";
import { type FeedbackSummary, summarize } from "./summary";
import type { FeedbackDraft, FeedbackEntry } from "./types";
import { buildEntry } from "./validate";

/** Versi aplikasi yang dibawa setiap maklum balas, supaya pemilik boleh tahu
 *  maklum balas itu datang daripada binaan yang mana. */
export const APP_VERSION = "0.0.0-alpha";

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
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
  /** JSON untuk dimuat turun oleh pemain. */
  exportJson: () => string;
  /** Kosongkan senarai tempatan dan stor (untuk ujian dan butang "Padam semua"). */
  reset: () => Promise<void>;
}

export const useFeedbackStore = create<FeedbackState>((set, get) => ({
  entries: [],
  loaded: false,

  load: async () => {
    try {
      const entries = await feedbackBackend.readAll();
      set({ entries, loaded: true });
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

    const entry = built.entry;
    // Tulis dahulu; senarai tempatan hanya berubah jika stor menerima.
    try {
      await feedbackBackend.write(entry);
    } catch {
      return { ok: false, error: "Tidak boleh menyimpan maklum balas pada peranti ini." };
    }
    set((state) => ({ entries: [...state.entries, entry] }));
    return { ok: true };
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
