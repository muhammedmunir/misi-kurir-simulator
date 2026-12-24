import { DurableObject } from "cloudflare:workers";
import type { LaporanSolo } from "@/bersama/akaun";
import type { StorGoogle } from "@/bersama/akaun-google";
import {
  type HasilBeli,
  type HasilSelaras,
  type PadamPemain,
  type PautanRekod,
  PemainKekal,
  type Profil,
  type RekodPemain,
  type Serahan,
  type StorPemain,
} from "@/bersama/pemain-kekal";

const REKOD = "rekod";
const DIPADAM = "dipadam";
const PEMILIK = "pemilik";

/** Satu objek bagi setiap pemain. Objek `kod:<hash>` dan `google:<hash>` hanya menyimpan pemilik pautan itu. */
export class Pemain extends DurableObject<unknown> {
  private readonly rekod: PemainKekal;

  constructor(ctx: DurableObjectState, env: unknown) {
    super(ctx, env);
    const { kv } = ctx.storage;
    const rekod = kv.get<RekodPemain>(REKOD);
    // Rekod yang wujud mengatasi tanda: ia hanya boleh dicipta semula oleh versi pelayan yang belum mengenal tanda itu.
    this.rekod = new PemainKekal(rekod, (r) => kv.put(REKOD, r), !rekod && kv.get<boolean>(DIPADAM));
  }

  buka(hash: string, look?: string): Profil | null {
    return this.rekod.buka(hash, look);
  }
  selaras(hash: string, solo: LaporanSolo): HasilSelaras | "dipadam" | null {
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
  keadaan(hash: string): { status: "ada" | "tiada" | "salah"; profil: Profil | null } {
    return { status: this.rekod.keadaan(hash), profil: this.rekod.profil() };
  }
  tetapkanGoogle(google: string): boolean {
    return this.rekod.tetapkanGoogle(google);
  }
  tambahPeranti(hash: string): Profil | null {
    return this.rekod.tambahPeranti(hash);
  }
  padam(hash: string): PautanRekod | null {
    const ada = this.rekod.keadaan(hash) === "ada";
    const hasil = this.rekod.padam(hash);
    // Hanya rekod sebenar meninggalkan tanda; jika tidak, sesiapa boleh menyekat nombor pemain yang belum berekod.
    if (ada) {
      this.ctx.storage.kv.delete(REKOD);
      this.ctx.storage.kv.put(DIPADAM, true);
    }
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
    if (hasil?.google) await ruang.get(ruang.idFromName(`google:${hasil.google}`)).tetapkanPemilik(null);
    return hasil !== null;
  };
}

export function storGoogle(ruang: DurableObjectNamespace<Pemain>, padam: PadamPemain): StorGoogle {
  const objek = (nama: string) => ruang.get(ruang.idFromName(nama));
  return {
    buka: async (id, hash) => objek(id).buka(hash),
    pemilik: async (akaun) => objek(`google:${akaun}`).pemilik(),
    async paut(akaun, id) {
      if (!(await objek(id).tetapkanGoogle(akaun))) return false;
      await objek(`google:${akaun}`).tetapkanPemilik(id);
      return true;
    },
    keadaan: async (id, hash) => objek(id).keadaan(hash),
    tambahPeranti: async (id, hash) => objek(id).tambahPeranti(hash),
    padam,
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
