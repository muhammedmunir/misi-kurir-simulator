import { hex, isPlayerId, isSecret } from "@/online/protocol";

export const ONLINE_ID_KEY = "mks-online-id";
type Identity = { playerId: string; secret: string };
let temporaryIdentity: Identity | undefined;

export function onlineIdentity(storage?: Storage): Identity {
  try {
    const target = storage ?? localStorage;
    const raw = target.getItem(ONLINE_ID_KEY);
    if (raw !== null) {
      try {
        const value: unknown = JSON.parse(raw);
        if (value && typeof value === "object" && "playerId" in value && "secret" in value) {
          const { playerId, secret } = value;
          if (isPlayerId(playerId) && isSecret(secret)) return { playerId, secret };
        }
      } catch {
        // Gantikan identiti yang rosak.
      }
    }
    const fresh = createIdentity();
    target.setItem(ONLINE_ID_KEY, JSON.stringify(fresh));
    return fresh;
  } catch {
    temporaryIdentity ??= createIdentity();
    return temporaryIdentity;
  }
}

function createIdentity(): Identity {
  return { playerId: crypto.randomUUID(), secret: hex(crypto.getRandomValues(new Uint8Array(16))) };
}
