import type { RemoteKind } from "@/online/presence";
import type { SnapEntry } from "@/online/protocol";
import { type RemoteTrack, createTrack, pushSample } from "@/online/remote-track";

export const remoteTracks = new Map<string, RemoteTrack>();

export function receiveSnapshot(entries: readonly SnapEntry[], now = performance.now()): void {
  for (const [id, x, z, h, vk, s] of entries) {
    let track = remoteTracks.get(id);
    if (!track) {
      track = createTrack();
      remoteTracks.set(id, track);
    }
    pushSample(track, { x, z, h, vk, s }, now);
  }
}

const palette = ["#ffb84d", "#5bd8d4", "#ef8a80", "#8caeff", "#b1db67", "#e995c8", "#c3a5fa", "#ffda75"];

export function remoteColor(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (Math.imul(hash, 31) + id.charCodeAt(i)) >>> 0;
  return palette[hash % palette.length];
}

export type VisibleRemote = {
  id: string;
  name: string;
  look?: string;
  x: number;
  z: number;
  h: number;
  vk: RemoteKind;
  lod: "penuh" | "penanda";
  label: boolean;
  opacity: number;
};

export const remoteView: { current: VisibleRemote[] } = { current: [] };
