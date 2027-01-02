import type { Pedestrian } from "@/world/pedestrians";

/** Senarai hidup yang dipaparkan; dibaca oleh trafik NPC, bantuan memandu dan `__mks.pedestrians()`. */
export const livePeds: { current: Pedestrian[] } = { current: [] };
