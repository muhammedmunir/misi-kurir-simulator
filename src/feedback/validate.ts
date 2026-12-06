/**
 * Pelan 040 — peraturan borang maklum balas.
 *
 * Semua ralat dalam Bahasa Melayu Malaysia kerana mesej ini dilihat pemain.
 * Fungsi ini dipanggil oleh store sebelum apa-apa ditulis ke IndexedDB.
 */
import { generateId } from "@/lib/utils";
import {
  CONFUSION_TAGS,
  type ConfusionTag,
  type FeedbackDraft,
  type FeedbackEntry,
  type FeedbackRating,
  NOTE_MAX,
  RATE_MAX,
  RATE_MIN,
  TAG_MAX,
  type ValidationResult,
} from "./types";

const KNOWN_TAGS = new Set<string>(CONFUSION_TAGS);

function isRating(value: number): value is FeedbackRating {
  return Number.isInteger(value) && value >= RATE_MIN && value <= RATE_MAX;
}

/** Bina entri daripada draf borang, atau kembalikan ralat Bahasa Melayu. */
export function buildEntry(
  draft: FeedbackDraft,
  context: { appVersion: string; scene: string; now: number },
): ValidationResult {
  if (!isRating(draft.rating)) {
    return { ok: false, error: `Penilaian mesti antara ${RATE_MIN} dan ${RATE_MAX}.` };
  }

  const note = draft.note ?? "";
  if (note.length > NOTE_MAX) {
    return { ok: false, error: `Maklum balas terlalu panjang (maksimum ${NOTE_MAX} aksara).` };
  }

  const picked = draft.confusion ?? [];
  if (picked.length > TAG_MAX) {
    return { ok: false, error: `Pilih tidak lebih daripada ${TAG_MAX} kekeliruan.` };
  }
  const seen = new Set<string>();
  for (const tag of picked) {
    if (!KNOWN_TAGS.has(tag)) {
      return { ok: false, error: "Terdapat kekeliruan yang tidak dikenali." };
    }
    if (seen.has(tag)) {
      return { ok: false, error: "Terdapat kekeliruan berulang." };
    }
    seen.add(tag);
  }

  if (!Number.isFinite(context.now) || context.now <= 0) {
    return { ok: false, error: "Masa maklum balas tidak sah." };
  }

  const entry: FeedbackEntry = {
    id: generateId(),
    createdAt: context.now,
    appVersion: context.appVersion,
    scene: context.scene,
    rating: draft.rating,
    confusion: picked as ConfusionTag[],
    note,
    gameMinutes: draft.gameMinutes ?? null,
    deliveries: draft.deliveries ?? null,
  };
  return { ok: true, entry };
}

/** Semak entri yang sudah lengkap (contohnya semasa membaca semula dari stor). */
export function validateFeedback(entry: FeedbackEntry): ValidationResult {
  if (!isRating(entry.rating)) {
    return { ok: false, error: `Penilaian mesti antara ${RATE_MIN} dan ${RATE_MAX}.` };
  }
  if (typeof entry.note !== "string" || entry.note.length > NOTE_MAX) {
    return { ok: false, error: `Maklum balas terlalu panjang (maksimum ${NOTE_MAX} aksara).` };
  }
  const picked = Array.isArray(entry.confusion) ? entry.confusion : [];
  if (picked.length > TAG_MAX) {
    return { ok: false, error: `Pilih tidak lebih daripada ${TAG_MAX} kekeliruan.` };
  }
  const seen = new Set<string>();
  for (const tag of picked) {
    if (!KNOWN_TAGS.has(tag)) return { ok: false, error: "Terdapat kekeliruan yang tidak dikenali." };
    if (seen.has(tag)) return { ok: false, error: "Terdapat kekeliruan berulang." };
    seen.add(tag);
  }
  if (!Number.isFinite(entry.createdAt) || entry.createdAt <= 0) {
    return { ok: false, error: "Masa maklum balas tidak sah." };
  }
  return { ok: true, entry };
}
