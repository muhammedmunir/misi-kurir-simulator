/** Pengesahan token ID Google. Hanya `sub` (nombor akaun) dibaca; e-mel dan nama sebenar tidak pernah disimpan. */
import { hashSecret } from "@/online/protocol";

export type KunciGoogle = JsonWebKey & { kid?: string };
const PENGELUAR = ["https://accounts.google.com", "accounts.google.com"];
/** Kelonggaran jam antara Google dengan pelayan. */
const LONGGAR_S = 60;

const bait = (s: string) =>
  Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)) as Uint8Array<ArrayBuffer>;
const json = (s: string): Record<string, unknown> => JSON.parse(new TextDecoder().decode(bait(s))) ?? {};

/**
 * Hash akaun Google, atau `null` jika token tidak sah untuk laman ini dan peranti ini. `nonce` mesti sama dengan hash
 * kunci peranti, jadi token yang dicuri tidak boleh dipakai dengan kunci lain.
 */
export async function akaunDaripadaToken(
  token: unknown,
  { klien, nonce, now }: { klien: string; nonce: string; now: number },
  kunci: (kid: string) => Promise<KunciGoogle | undefined>,
): Promise<string | null> {
  if (typeof token !== "string" || token.length > 4096) return null;
  const bahagian = token.split(".");
  if (bahagian.length !== 3 || !klien) return null;
  try {
    const [kepala, isi, tandatangan] = bahagian;
    const { alg, kid } = json(kepala);
    const { iss, aud, exp, sub, nonce: diterima } = json(isi);
    if (alg !== "RS256" || typeof kid !== "string") return null;
    if (!PENGELUAR.includes(iss as string) || aud !== klien || diterima !== nonce) return null;
    if (typeof exp !== "number" || exp + LONGGAR_S <= now / 1000) return null;
    if (typeof sub !== "string" || !/^\d{1,255}$/.test(sub)) return null;
    const jwk = await kunci(kid);
    if (!jwk) return null;
    const rsa = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" };
    const awam = await crypto.subtle.importKey("jwk", { kty: jwk.kty, n: jwk.n, e: jwk.e }, rsa, false, ["verify"]);
    const sah = await crypto.subtle.verify(
      rsa.name,
      awam,
      bait(tandatangan),
      new TextEncoder().encode(`${kepala}.${isi}`),
    );
    return sah ? hashSecret(`google:${sub}`) : null;
  } catch {
    return null;
  }
}

/** Kunci awam Google disimpan mengikut tempoh Cache-Control, dan diambil semula apabila Google menukar kunci. */
export function kunciGoogle(ambil: typeof fetch = (...a) => fetch(...a), jam: () => number = Date.now) {
  let simpanan: { kunci: KunciGoogle[]; tamat: number; diambil: number } | undefined;
  return async (kid: string): Promise<KunciGoogle | undefined> => {
    const now = jam();
    const ada = simpanan?.kunci.find((k) => k.kid === kid);
    if (simpanan && now < simpanan.tamat && (ada || now - simpanan.diambil < 60_000)) return ada;
    const jawapan = await ambil("https://www.googleapis.com/oauth2/v3/certs");
    if (!jawapan.ok) throw new Error("Kunci Google tidak dapat diambil");
    const { keys } = (await jawapan.json()) as { keys?: KunciGoogle[] };
    const umur = Number(/max-age=(\d+)/.exec(jawapan.headers.get("Cache-Control") ?? "")?.[1] ?? 300);
    simpanan = { kunci: keys ?? [], tamat: now + umur * 1000, diambil: now };
    return simpanan.kunci.find((k) => k.kid === kid);
  };
}
