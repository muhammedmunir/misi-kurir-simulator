/**
 * Pelan 040 — jenis borang maklum balas.
 *
 * Maklum balas disimpan dalam stor IndexedDB "feedback" yang BERASINGAN daripada
 * simpanan permainan. SAVE_VERSION kekal 1: pemain tidak pernah hilang simpanan
 * kerana ada ciri maklum balas baharu (plans/HALA-TUJU.md, prinsip 3).
 */

/** 1 = mengelirukan, 5 = jelas. */
export const RATE_MIN = 1;
export const RATE_MAX = 5;

export type FeedbackRating = 1 | 2 | 3 | 4 | 5;

/** Had nota. Dihadkan pada input (maxLength) dan pada validateFeedback. */
export const NOTE_MAX = 300;

/** Bilangan maksimum tag kekeliruan yang boleh dipilih. */
export const TAG_MAX = 4;

/**
 * Tag kekeliruan. Turutan dalam senarai ini menentukan susunan seri dalam
 * `summarize().topTags` — senarai yang sama turut menjadi senarai paparan borang.
 */
export const CONFUSION_TAGS = [
  "tak-tahu-di-mana",
  "tak-tahu-cara",
  "terlalu-lambat",
  "wang",
  "kenderaan",
  "teks",
  "kawalan",
  "lain",
] as const;

export type ConfusionTag = (typeof CONFUSION_TAGS)[number];

/** Label paparan Bahasa Melayu untuk setiap tag. */
export const CONFUSION_LABELS: Record<ConfusionTag, string> = {
  "tak-tahu-di-mana": "Tak tahu ke mana nak pergi",
  "tak-tahu-cara": "Tak tahu cara buat",
  "terlalu-lambat": "Terlalu lambat / masa tidak cukup",
  wang: "Bayaran dan harga mengelirukan",
  kenderaan: "Naik, turun atau tukar kenderaan",
  teks: "Teks tidak jelas",
  kawalan: "Kawalan (sentuh atau papan kekunci)",
  lain: "Lain-lain",
};

export interface FeedbackEntry {
  id: string;
  /** Epoch ms (UTC). Dipapar dalam waktu tempatan pemain. */
  createdAt: number;
  appVersion: string;
  /** Scene semasa borang dihantar. */
  scene: string;
  rating: FeedbackRating;
  confusion: ConfusionTag[];
  /** Boleh kosong. Disimpan verbatim; dipaparan melalui React (auto-escape). */
  note: string;
  /** Menit dunia permainan semasa; null jika di luar permainan. */
  gameMinutes: number | null;
  /** Jumlah penghantaran pemain; null jika tiada pemain. */
  deliveries: number | null;
  /** Tiada = kekal pada peranti sahaja, termasuk entri lama yang ditulis sebelum pelayan menerima maklum balas. */
  status?: "menunggu" | "dihantar";
}

/** Input borang sebelum id/masa/versi ditambah. */
export interface FeedbackDraft {
  rating: number;
  confusion: string[];
  note: string;
  gameMinutes?: number | null;
  deliveries?: number | null;
}

export type ValidationResult = { ok: true; entry: FeedbackEntry } | { ok: false; error: string };
