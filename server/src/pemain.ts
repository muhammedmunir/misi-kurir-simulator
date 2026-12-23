import { DurableObject } from "cloudflare:workers";
import type { LaporanSolo } from "@/bersama/akaun";
import {
  type HasilBeli,
  type HasilSelaras,
  type PadamPemain,
  PemainKekal,
  type Profil,
  type RekodPemain,
  type Serahan,
  type StorPemain,
} from "@/bersama/pemain-kekal";

const REKOD = "rekod";
const PEMILIK = "pemilik";

/** Satu objek bagi setiap pemain. Objek bernama `kod:<hash>` hanya menyimpan pemilik kod pemulihan itu. */
export class Pemain extends DurableObject<unknown> {
  private readonly rekod: PemainKekal;

  constructor(ctx: DurableObjectState, env: unknown) {
    super(ctx, env);
    this.rekod = new PemainKekal(ctx.storage.kv.get<RekodPemain>(REKOD), (r) => ctx.storage.kv.put(REKOD, r));
  }

  buka(hash: string, look?: string): Profil | null {
    return this.rekod.buka(hash, look);
  }
  selaras(hash: string, solo: LaporanSolo): HasilSelaras | null {
    return this.rekod.selaras(hash, solo, Date.now());
  }
  kredit(serahan: Serahan): void {
    this.rekod.kredit(serahan);
  }
  beli(id: string): HasilBeli {
    return this.rekod.beli(id);
  }
  tetapkanKod(kod: string): string | undefined {
    return this.rekod.tetapkanKod(kod);
  }
  pindah(hash: string): Profil | null {
    return this.rekod.pindah(hash);
  }
  async padam(hash: string): Promise<{ kod?: string } | null> {
    const hasil = this.rekod.padam(hash);
    if (hasil) await this.ctx.storage.deleteAll();
    return hasil;
  }

  tetapkanPemilik(id: string | null): void {
    if (id) this.ctx.storage.kv.put(PEMILIK, id);
    else this.ctx.storage.kv.delete(PEMILIK);
  }
  pemilik(): string | null {
    return this.ctx.storage.kv.get<string>(PEMILIK) ?? null;
  }
}

export function padamPemain(ruang: DurableObjectNamespace<Pemain>): PadamPemain {
  return async (id, hash) => {
    const hasil = await ruang.get(ruang.idFromName(id)).padam(hash);
    if (hasil?.kod) await ruang.get(ruang.idFromName(`kod:${hasil.kod}`)).tetapkanPemilik(null);
    return hasil !== null;
  };
}

export function storPemain(ruang: DurableObjectNamespace<Pemain>): StorPemain {
  const pemain = (id: string) => ruang.get(ruang.idFromName(id));
  const kod = (hash: string) => ruang.get(ruang.idFromName(`kod:${hash}`));
  return {
    buka: async (id, hash, look) => pemain(id).buka(hash, look),
    selaras: async (id, hash, solo) => pemain(id).selaras(hash, solo),
    kredit: async (id, serahan) => pemain(id).kredit(serahan),
    beli: async (id, kenderaan) => pemain(id).beli(kenderaan),
    async tetapkanKod(id, hash) {
      await kod(hash).tetapkanPemilik(id);
      const lama = await pemain(id).tetapkanKod(hash);
      if (lama) await kod(lama).tetapkanPemilik(null);
    },
    async pulih(kodHash, hash) {
      const playerId = await kod(kodHash).pemilik();
      if (!playerId) return null;
      const profil = await pemain(playerId).pindah(hash);
      return profil && { playerId, ...(profil.look ? { look: profil.look } : {}) };
    },
  };
}
