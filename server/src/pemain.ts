import { DurableObject } from "cloudflare:workers";
import type { LaporanSolo } from "@/bersama/akaun";
import type { KeadaanRekod, StorGoogle } from "@/bersama/akaun-google";
import type { BacaanAwan, HantarSimpanan } from "@/bersama/awan";
import {
  type BacaAwan,
  type HasilBeli,
  type HasilHaus,
  type HasilSelaras,
  type KonflikAwan,
  type PadamPemain,
  type PautanRekod,
  PemainKekal,
  type Profil,
  type RekodPemain,
  type Serahan,
  type StorPemain,
} from "@/bersama/pemain-kekal";
import type { HausMessage } from "@/online/protocol";
import { type Sandaran, storSandaran } from "./sandaran";

const REKOD = "rekod";
const DIPADAM = "dipadam";
const PEMILIK = "pemilik";
/** Wujud semasa satu salinan ke sandaran sedang menunggu penggera. */
const KOTOR = "kotor";
const TANGGUH_SALIN_MS = 60 * 60 * 1000;

type Env = { SANDARAN?: DurableObjectNamespace<Sandaran> };

/** Satu objek bagi setiap pemain. Objek `kod:<hash>` dan `google:<hash>` hanya menyimpan pemilik pautan itu. */
export class Pemain extends DurableObject<Env> {
  private rekod: PemainKekal;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    const { kv } = ctx.storage;
    const rekod = kv.get<RekodPemain>(REKOD);
    // Rekod yang wujud mengatasi tanda: ia hanya boleh dicipta semula oleh versi pelayan yang belum mengenal tanda itu.
    this.rekod = this.bina(rekod, !rekod && kv.get<boolean>(DIPADAM));
  }

  private bina(rekod: RekodPemain | undefined, dipadam?: boolean): PemainKekal {
    return new PemainKekal(
      rekod,
      (r) => {
        this.ctx.storage.kv.put(REKOD, r);
        this.tandaKotor();
      },
      dipadam,
    );
  }

  /** Banyak perubahan dalam sejam menjadi satu salinan, supaya had permintaan harian tidak cepat habis. */
  private tandaKotor() {
    const { kv } = this.ctx.storage;
    if (!this.env.SANDARAN || kv.get<boolean>(KOTOR)) return;
    kv.put(KOTOR, true);
    void this.ctx.storage.setAlarm(Date.now() + TANGGUH_SALIN_MS);
  }

  async alarm(): Promise<void> {
    const id = this.ctx.id.name;
    // Tanda dibuang dahulu: perubahan yang tiba semasa salinan dihantar mesti menjadualkan salinan baharu.
    this.ctx.storage.kv.delete(KOTOR);
    if (id && this.env.SANDARAN) await storSandaran({ SANDARAN: this.env.SANDARAN }).salin(id, this.salinan());
  }

  salinan(): string | null {
    const rekod = this.ctx.storage.kv.get<RekodPemain>(REKOD);
    return rekod ? JSON.stringify(rekod) : null;
  }

  /** `false` = rekod semasa dikekalkan, atau pemain sudah memadam rekodnya. */
  pulihSandaran(rekod: RekodPemain): boolean {
    const { kv } = this.ctx.storage;
    if (kv.get(REKOD) || kv.get(DIPADAM)) return false;
    kv.put(REKOD, rekod);
    this.rekod = this.bina(rekod);
    this.tandaKotor();
    return true;
  }

  buka(hash: string, look?: string): Profil | null {
    return this.rekod.buka(hash, look);
  }
  selaras(hash: string, solo: LaporanSolo, hantar?: HantarSimpanan): HasilSelaras | KonflikAwan | "dipadam" | null {
    return this.rekod.selaras(hash, solo, Date.now(), hantar);
  }
  bacaAwan(hash: string, rev: number): BacaanAwan | "dipadam" | null {
    return this.rekod.bacaAwan(hash, rev);
  }
  terpautGoogle(): boolean {
    return this.rekod.terpautGoogle();
  }
  kredit(serahan: Serahan): void {
    this.rekod.kredit(serahan);
  }
  beli(id: string): HasilBeli {
    return this.rekod.beli(id);
  }
  haus(m: HausMessage, spot: { x: number; z: number } | undefined): HasilHaus {
    return this.rekod.haus(m, spot);
  }
  tetapkanKod(kod: string): string | undefined {
    return this.rekod.tetapkanKod(kod);
  }
  pindah(hash: string): Profil | null {
    return this.rekod.pindah(hash);
  }
  keadaan(hash: string): KeadaanRekod {
    const permainan = this.rekod.ringkasAwan();
    return { status: this.rekod.keadaan(hash), profil: this.rekod.profil(), ...(permainan ? { permainan } : {}) };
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
      this.tandaKotor();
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

/** Pautan kod dan Google dibina semula daripada rekod, tanpa mengambil alih pautan yang sudah dipakai. */
export async function pulihPemain(
  ruang: DurableObjectNamespace<Pemain>,
  id: string,
  rekod: RekodPemain,
): Promise<boolean> {
  if (!(await ruang.get(ruang.idFromName(id)).pulihSandaran(rekod))) return false;
  for (const nama of [rekod.kod && `kod:${rekod.kod}`, rekod.google && `google:${rekod.google}`]) {
    if (!nama) continue;
    const pautan = ruang.get(ruang.idFromName(nama));
    if (!(await pautan.pemilik())) await pautan.tetapkanPemilik(id);
  }
  return true;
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

export const bacaAwanPemain =
  (ruang: DurableObjectNamespace<Pemain>): BacaAwan =>
  async (id, hash, rev) =>
    ruang.get(ruang.idFromName(id)).bacaAwan(hash, rev);

export function storPemain(ruang: DurableObjectNamespace<Pemain>): StorPemain {
  const pemain = (id: string) => ruang.get(ruang.idFromName(id));
  const kod = (hash: string) => ruang.get(ruang.idFromName(`kod:${hash}`));
  return {
    buka: async (id, hash, look) => pemain(id).buka(hash, look),
    selaras: async (id, hash, solo, hantar) => pemain(id).selaras(hash, solo, hantar),
    kredit: async (id, serahan) => pemain(id).kredit(serahan),
    beli: async (id, kenderaan) => pemain(id).beli(kenderaan),
    haus: async (id, m, spot) => pemain(id).haus(m, spot && { x: spot.x, z: spot.z }),
    async tetapkanKod(id, hash) {
      await kod(hash).tetapkanPemilik(id);
      const lama = await pemain(id).tetapkanKod(hash);
      if (lama) await kod(lama).tetapkanPemilik(null);
    },
    async pulih(kodHash, hash) {
      const playerId = await kod(kodHash).pemilik();
      if (!playerId) return null;
      const profil = await pemain(playerId).pindah(hash);
      if (!profil) return null;
      const google = await pemain(playerId).terpautGoogle();
      return { playerId, ...(profil.look ? { look: profil.look } : {}), ...(google ? { google } : {}) };
    },
  };
}
