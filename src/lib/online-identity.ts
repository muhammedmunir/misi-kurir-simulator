import { hex, isPlayerId, isSecret } from "@/online/protocol";

export const ONLINE_ID_KEY = "mks-online-id";
export const KUNCI_JEJAK_AWAN = "mks-online-awan";
export type Identity = { playerId: string; secret: string };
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

/** Ambil alih identiti yang dipulihkan. `false` apabila pelayar menyekat storan; identiti kekal untuk sesi ini. */
export function adoptIdentity(identity: Identity, storage?: Storage): boolean {
  temporaryIdentity = identity;
  try {
    const target = storage ?? localStorage;
    // Jejak simpanan akaun lama tidak boleh membenarkan peranti ini menindih permainan dalam akaun baharu.
    if (onlineIdentity(target).playerId !== identity.playerId) target.removeItem(KUNCI_JEJAK_AWAN);
    target.setItem(ONLINE_ID_KEY, JSON.stringify(identity));
    return true;
  } catch {
    return false;
  }
}

const GOOGLE_KEY = "mks-online-google";

/** Peranti ini pernah dipautkan dengan akaun Google. Hanya untuk paparan; pelayan yang menentukan akses. */
export function terpautGoogle(): boolean {
  try {
    return localStorage.getItem(GOOGLE_KEY) === "1";
  } catch {
    return false;
  }
}

export function tandaGoogle(): void {
  try {
    localStorage.setItem(GOOGLE_KEY, "1");
  } catch {
    // Tanpa storan, pautan tetap wujud pada pelayan.
  }
}

export function lupaGoogle(): void {
  try {
    localStorage.removeItem(GOOGLE_KEY);
  } catch {
    // Pelayar menyekat storan, jadi tiada tanda yang disimpan.
  }
}

export function adaIdentiti(): boolean {
  try {
    return localStorage.getItem(ONLINE_ID_KEY) !== null;
  } catch {
    return temporaryIdentity !== undefined;
  }
}

/** Lupakan identiti, nama samaran dan watak online pada peranti ini. */
export function lupakanIdentiti(storage?: Storage): void {
  temporaryIdentity = undefined;
  try {
    const target = storage ?? localStorage;
    for (const kunci of Object.keys(target)) if (kunci.startsWith("mks-online-")) target.removeItem(kunci);
  } catch {
    // Pelayar menyekat storan, jadi tiada apa yang disimpan.
  }
}

export const createSecret = (): string => hex(crypto.getRandomValues(new Uint8Array(16)));

export function createIdentity(): Identity {
  return { playerId: crypto.randomUUID(), secret: createSecret() };
}
