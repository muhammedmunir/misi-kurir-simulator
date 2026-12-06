/**
 * Pelan 040 — metrik maklum balas.
 *
 * Setiap angka di sini dikira dengan kod dan diuji dalam feedback.test.ts.
 * "Keliru" = rating <= 2 (dua skala terendah).
 */
import { CONFUSION_TAGS, type ConfusionTag, type FeedbackEntry } from "./types";

export interface TagCount {
  tag: ConfusionTag;
  count: number;
}

export interface FeedbackSummary {
  count: number;
  /** Purata rating, dibundar satu perpuluhan. 0 jika tiada entri. */
  average: number;
  /** Peratus entri dengan rating <= 2, dibundar bintang penuh. 0 jika tiada entri. */
  confusedPercent: number;
  /** Tag mengikut bilangan, susun turun. Seri dipecah ikut turutan CONFUSION_TAGS. */
  topTags: TagCount[];
}

const CONFUSED_MAX_RATING = 2;

export function summarize(entries: readonly FeedbackEntry[]): FeedbackSummary {
  const count = entries.length;
  if (count === 0) {
    return { count: 0, average: 0, confusedPercent: 0, topTags: [] };
  }

  let total = 0;
  let confused = 0;
  const counts = new Map<ConfusionTag, number>();
  for (const entry of entries) {
    total += entry.rating;
    if (entry.rating <= CONFUSED_MAX_RATING) confused += 1;
    for (const tag of entry.confusion) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }

  const topTags = [...counts.entries()]
    .map(([tag, n]) => ({ tag, count: n }))
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      // Seri: ikut turutan CONFUSION_TAGS supaya keputusan boleh diulang.
      return CONFUSION_TAGS.indexOf(a.tag) - CONFUSION_TAGS.indexOf(b.tag);
    });

  return {
    count,
    average: Math.round((total / count) * 10) / 10,
    confusedPercent: Math.round((confused / count) * 100),
    topTags,
  };
}
