import { onlineEndpoint, onlineUrl } from "@/lib/online-client";
import type { FeedbackEntry } from "./types";

/** Binaan tanpa pelayan menyimpan maklum balas pada peranti sahaja. */
export const adaPelayanMaklum = (): boolean => Boolean(onlineUrl());

export async function hantarMaklum({ status: _, ...entri }: FeedbackEntry): Promise<boolean> {
  try {
    const jawapan = await fetch(onlineEndpoint("/maklum-balas"), {
      method: "POST",
      body: JSON.stringify(entri),
      signal: AbortSignal.timeout(12_000),
    });
    return jawapan.ok;
  } catch {
    return false;
  }
}
