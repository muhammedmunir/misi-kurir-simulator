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
