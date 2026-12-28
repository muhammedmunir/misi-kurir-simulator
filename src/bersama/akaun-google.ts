/** Paut dan masuk dengan akaun Google. Aliran yang sama dalam Worker dan pelayan tiruan. */
import { hashSecret, isPlayerId, isSecret } from "@/online/protocol";
import type { RingkasPermainan } from "./awan";
import type { PadamPemain, Profil, StorPemain } from "./pemain-kekal";

export type StorGoogle = Pick<StorPemain, "buka"> & {
  pemilik(akaun: string): Promise<string | null>;
  /** Pautkan akaun kepada pemain. `false` apabila pemain itu sudah dipautkan dengan akaun Google lain. */
  paut(akaun: string, id: string): Promise<boolean>;
  keadaan(id: string, hash: string): Promise<KeadaanRekod>;
  tambahPeranti(id: string, hash: string): Promise<Profil | null>;
  padam: PadamPemain;
};
export type KeadaanRekod = {
  status: "ada" | "tiada" | "salah";
  profil: Profil | null;
  permainan?: RingkasPermainan;
};
export type HasilGoogle =
  | { status: 200; isi: { hasil: "dipaut" } | { hasil: "masuk"; playerId: string; look?: string } }
  | { status: 409; isi: { code: "ganti"; akaun: Ringkas; peranti: Ringkas; permainan?: RingkasPermainan } }
  | { status: 401 | 403 | 422; isi: { code: "token" | "kunci-salah" | "akaun-lain" } };
type Ringkas = { money: number; xp: number; vehicles: number };

const ringkas = ({ money, xp, vehicles }: Profil): Ringkas => ({ money, xp, vehicles: vehicles.length });
/** Rekod yang belum mempunyai XP atau kenderaan baharu tidak perlu ditanya sebelum ditinggalkan. */
const adaKemajuan = (p: Profil | null): p is Profil => !!p && (p.delivered > 0 || p.xp > 0 || p.vehicles.length > 1);

/** `sahkan` menukar token Google kepada hash akaun, atau `null`. */
export async function sambungGoogle(
  stor: StorGoogle,
  badan: string,
  sahkan: (token: unknown, nonce: string) => Promise<string | null>,
): Promise<HasilGoogle> {
  let isi: Record<string, unknown> = {};
  try {
    if (badan.length <= 8192) isi = JSON.parse(badan) ?? {};
  } catch {
    // Badan yang rosak ditolak bersama token yang tidak sah.
  }
  const { token, playerId, secret, ganti } = isi;
  const salah = { status: 401, isi: { code: "token" } } as const;
  if (!isPlayerId(playerId) || !isSecret(secret)) return salah;
  const hash = await hashSecret(secret);
  const akaun = await sahkan(token, hash);
  if (!akaun) return salah;

  const pemilik = await stor.pemilik(akaun);
  if (pemilik) {
    const peranti = pemilik === playerId ? null : await stor.keadaan(playerId, hash);
    const kemajuan = peranti?.status === "ada" ? peranti.profil : null;
    if (adaKemajuan(kemajuan) && ganti !== true) {
      const { profil, permainan } = await stor.keadaan(pemilik, hash);
      if (profil)
        return {
          status: 409,
          isi: {
            code: "ganti",
            akaun: ringkas(profil),
            peranti: ringkas(kemajuan),
            ...(permainan ? { permainan } : {}),
          },
        };
    }
    const profil = await stor.tambahPeranti(pemilik, hash);
    if (profil) {
      if (peranti?.status === "ada") await stor.padam(playerId, hash);
      return {
        status: 200,
        isi: { hasil: "masuk", playerId: pemilik, ...(profil.look ? { look: profil.look } : {}) },
      };
    }
  }
  // Akaun baharu, atau rekodnya sudah dipadam: pautkan kemajuan peranti ini.
  if (!(await stor.buka(playerId, hash))) return { status: 403, isi: { code: "kunci-salah" } };
  if (!(await stor.paut(akaun, playerId))) return { status: 422, isi: { code: "akaun-lain" } };
  return { status: 200, isi: { hasil: "dipaut" } };
}
