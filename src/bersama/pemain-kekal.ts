/**
 * Kemajuan online yang kekal bagi seorang pemain (Pelan O3): watak, wang, XP dan kenderaan. Tiada e-mel, nama sebenar
 * atau kata laluan disimpan; kunci peranti, kod pemulihan dan nombor akaun Google hanya disimpan sebagai hash. Dipakai oleh Worker dan
 * pelayan tiruan yang sama.
 */
import { hadiahAntara, tahapDaripada } from "@/career/tahap";
import { STARTING_MONEY } from "@/data/economy";
import { watakSama } from "@/online/courier-look";
import type { HausMessage, RalatKekal } from "@/online/protocol";
import { ROOM_CODE_ALPHABET } from "@/online/room-code";
import { STARTER_VEHICLE_ID, modelOf } from "@/vehicles/catalog";
import { type JejakSolo, type LaporanSolo, gabungSolo } from "./akaun";
import {
  type BacaanAwan,
  type HantarSimpanan,
  type KepalaAwan,
  type RingkasPermainan,
  type SimpananAwan,
  bolehTindih,
  kepalaAwan,
} from "./awan";
import { type Haus, laksanaHaus } from "./haus";

type Titik = { x: number; z: number };
export type Profil = {
  money: number;
  xp: number;
  delivered: number;
  vehicles: string[];
  look?: string;
  /** Sentiasa ada daripada pelayan ini; kenderaan tanpa entri masih baharu. */
  haus?: Haus;
};
export type RekodPemain = Profil & {
  hash: string;
  /** Kunci peranti lain yang masuk melalui akaun Google yang sama. */
  lain?: string[];
  google?: string;
  kod?: string;
  resit?: string[];
  solo?: JejakSolo[];
  kreditPapan?: number;
  hausRev?: number;
  /** Simpanan penuh permainan solo; hanya bagi akaun yang dipautkan dengan Google. */
  awan?: SimpananAwan;
};
export type HasilSelaras = {
  profil: Profil;
  papan: { serahan: number; wang: number } | null;
  rev?: number;
  hausRev?: number;
};
/** Akaun memegang permainan yang belum dilihat oleh peranti ini; tiada apa-apa yang diubah. */
export type KonflikAwan = { konflik: KepalaAwan };
export type RalatBeli = Exclude<RalatKekal, "tetamu">;
export type HasilBeli = { ok: true; profil: Profil } | { ok: false; e: RalatBeli };
export type HasilHaus =
  | { ok: true; profil: Profil; nilai: number[]; pindah?: Titik }
  | { ok: false; e: RalatKekal; profil: Profil | null };
/** `resit` unik bagi setiap serahan, supaya kredit yang diulang selepas ralat rangkaian tidak dibayar dua kali. */
export type Serahan = { resit: string; money: number; xp: number };
const RESIT_DISIMPAN = 40;

/** Peranti tambahan bagi satu akaun Google; yang paling lama digugurkan. */
const PERANTI_LAIN = 4;

export const PANJANG_KOD = 16;

export const tahapDaripadaXP = (xp: number): number => tahapDaripada(xp).level;

/** 16 aksara daripada 31 simbol (kira-kira 79 bit), tanpa aksara yang mudah tertukar. */
export function buatKod(rawak: (bilangan: number) => Uint8Array): string {
  let kod = "";
  // Bait 248 ke atas ditolak supaya setiap simbol sama kerap.
  while (kod.length < PANJANG_KOD)
    for (const b of rawak(PANJANG_KOD))
      if (b < 248 && kod.length < PANJANG_KOD) kod += ROOM_CODE_ALPHABET[b % ROOM_CODE_ALPHABET.length];
  return kod;
}

export function kemasKod(input: unknown): string | null {
  if (typeof input !== "string" || input.length > 64) return null;
  const kod = input.toUpperCase().replace(/[\s-]/g, "");
  return kod.length === PANJANG_KOD && [...kod].every((c) => ROOM_CODE_ALPHABET.includes(c)) ? kod : null;
}

export const paparKod = (kod: string): string => kod.match(/.{4}/g)?.join("-") ?? kod;

export class PemainKekal {
  constructor(
    private rekod: RekodPemain | undefined,
    private readonly simpan: (rekod: RekodPemain) => void,
    /** Rekod ini pernah dipadam oleh pemain; peranti lain yang masih memegang nombornya tidak boleh menciptanya semula. */
    private dipadam = false,
  ) {}

  private tulis(baharu: RekodPemain) {
    this.rekod = baharu;
    this.simpan(baharu);
  }

  profil(): Profil | null {
    if (!this.rekod) return null;
    const { money, xp, delivered, vehicles, look, haus } = this.rekod;
    return { money, xp, delivered, vehicles: [...vehicles], ...(look ? { look } : {}), haus: { ...haus } };
  }

  private kenal(hash: string): boolean {
    return this.rekod?.hash === hash || !!this.rekod?.lain?.includes(hash);
  }

  /** `tiada` = belum ada rekod; `salah` = rekod milik kunci lain. */
  keadaan(hash: string): "ada" | "tiada" | "salah" {
    return !this.rekod ? "tiada" : this.kenal(hash) ? "ada" : "salah";
  }

  /** Buka rekod, atau cipta apabila pemain pertama kali masuk. `null` = kunci tidak sepadan atau rekod sudah dipadam. */
  buka(hash: string, look?: string): Profil | null {
    const r = this.rekod;
    if (this.dipadam || (r && !this.kenal(hash))) return null;
    if (!r)
      this.tulis({
        hash,
        money: STARTING_MONEY,
        xp: 0,
        delivered: 0,
        vehicles: [STARTER_VEHICLE_ID],
        ...(look ? { look } : {}),
      });
    // Lelaki atau perempuan ditetapkan sekali sahaja; rambut dan pakaian boleh ditukar di kedai.
    else if (look && look !== r.look && watakSama(r.look, look)) this.tulis({ ...r, look });
    return this.profil();
  }

  /** Serapkan kemajuan solo. `null` = kunci peranti tidak sepadan. */
  selaras(
    hash: string,
    solo: LaporanSolo,
    now: number,
    diterima?: HantarSimpanan,
  ): HasilSelaras | KonflikAwan | "dipadam" | null {
    if (this.dipadam) return "dipadam";
    if (!this.buka(hash)) return null;
    const lama = this.rekod?.awan;
    // Dasar Privasi: simpanan penuh hanya disimpan bagi akaun yang dipautkan oleh pemain.
    const hantar = this.rekod?.google ? diterima : undefined;
    if (hantar && lama && !bolehTindih(lama, hantar.asas, hash, solo.salasilah)) return { konflik: kepalaAwan(lama) };
    const { akaun, papan } = gabungSolo(this.rekod as RekodPemain, solo, now);
    const awan: SimpananAwan | undefined = hantar && {
      rev: (lama?.rev ?? 0) + 1,
      hash,
      salasilah: solo.salasilah,
      data: hantar.data,
      ringkas: { ...hantar.ringkas, pada: now },
    };
    this.tulis({ ...(this.rekod as RekodPemain), ...akaun, ...(awan ? { awan } : {}) });
    const { hausRev } = akaun;
    return {
      profil: this.profil() as Profil,
      papan,
      ...(awan ? { rev: awan.rev } : {}),
      ...(hausRev ? { hausRev } : {}),
    };
  }

  /** Simpanan penuh akaun ini. Isinya tidak diulang apabila peranti sudah memegang `rev` itu. */
  bacaAwan(hash: string, rev: number): BacaanAwan | "dipadam" | null {
    if (this.dipadam) return "dipadam";
    if (this.rekod && !this.kenal(hash)) return null;
    const awan = this.rekod?.awan;
    if (!awan) return { rev: 0 };
    return {
      ...kepalaAwan(awan),
      ...(awan.rev === rev ? {} : { simpanan: awan.data }),
      ...(awan.hash === hash ? { sendiri: true } : {}),
    };
  }

  ringkasAwan(): RingkasPermainan | undefined {
    return this.rekod?.awan?.ringkas;
  }

  terpautGoogle(): boolean {
    return !!this.rekod?.google;
  }

  kredit({ resit, money, xp }: Serahan): void {
    const r = this.rekod;
    if (!r || r.resit?.includes(resit)) return;
    this.tulis({
      ...r,
      money: r.money + money + hadiahAntara(r.xp, r.xp + xp),
      xp: r.xp + xp,
      delivered: r.delivered + 1,
      resit: [...(r.resit ?? []), resit].slice(-RESIT_DISIMPAN),
    });
  }

  beli(id: string): HasilBeli {
    const r = this.rekod;
    const model = modelOf(id);
    if (!r || !model) return { ok: false, e: "kenderaan" };
    if (r.vehicles.includes(id)) return { ok: false, e: "sudah-ada" };
    if (tahapDaripadaXP(r.xp) < (model.minLevel ?? 1)) return { ok: false, e: "tahap" };
    if (r.money < model.price) return { ok: false, e: "wang" };
    this.tulis({ ...r, money: r.money - model.price, vehicles: [...r.vehicles, id] });
    return { ok: true, profil: this.profil() as Profil };
  }

  /** Haus, servis, isian atau tundaan di dalam bilik; `spot` ialah kedudukan pemain yang disahkan oleh bilik. */
  haus(m: HausMessage, spot: Titik | undefined): HasilHaus {
    const r = this.rekod;
    const hasil = r ? laksanaHaus(r, m, spot) : ({ ok: false, e: "kenderaan" } as const);
    if (!r || !hasil.ok) {
      // Bayaran ditolak, tetapi haus yang dilaporkan bersamanya tetap berlaku.
      const lapor = r && laksanaHaus(r, { ...m, b: undefined }, spot);
      if (r && lapor?.ok) this.tulis({ ...r, haus: { ...r.haus, [m.id]: lapor.nilai }, hausRev: (r.hausRev ?? 0) + 1 });
      return { ok: false, e: hasil.ok ? "kenderaan" : hasil.e, profil: this.profil() };
    }
    const { money, nilai, pindah } = hasil;
    this.tulis({ ...r, money, haus: { ...r.haus, [m.id]: nilai }, hausRev: (r.hausRev ?? 0) + 1 });
    return { ok: true, profil: this.profil() as Profil, nilai, ...(pindah ? { pindah } : {}) };
  }

  /** Simpan hash kod baharu; pulangkan hash kod lama supaya ia dibatalkan. */
  tetapkanKod(kod: string): string | undefined {
    const r = this.rekod;
    if (r) this.tulis({ ...r, kod });
    return r?.kod;
  }

  /** Pautkan akaun Google. `false` apabila rekod sudah dipautkan dengan akaun lain; pautan itu tidak pernah diganti. */
  tetapkanGoogle(google: string): boolean {
    const r = this.rekod;
    if (!r || (r.google && r.google !== google)) return false;
    if (!r.google) this.tulis({ ...r, google });
    return true;
  }

  /** Benarkan satu lagi peranti membuka rekod ini tanpa mengeluarkan peranti yang sedia ada. */
  tambahPeranti(hash: string): Profil | null {
    const r = this.rekod;
    if (r && !this.kenal(hash)) this.tulis({ ...r, lain: [...(r.lain ?? []), hash].slice(-PERANTI_LAIN) });
    return this.profil();
  }

  /** Lupakan rekod ini. `null` = kunci peranti tidak sepadan; hasilnya ialah hash yang pautannya perlu dibuang. */
  padam(hash: string): PautanRekod | null {
    const r = this.rekod;
    if (!r) return {};
    if (!this.kenal(hash)) return null;
    this.rekod = undefined;
    this.dipadam = true;
    return { ...(r.kod ? { kod: r.kod } : {}), ...(r.google ? { google: r.google } : {}) };
  }

  /** Peranti baharu mengambil alih rekod dengan kod pemulihan; semua peranti lama tidak lagi boleh membukanya. */
  pindah(hash: string): Profil | null {
    if (this.rekod) {
      const { lain: _, ...r } = this.rekod;
      this.tulis({ ...r, hash });
    }
    return this.profil();
  }
}

export type PautanRekod = { kod?: string; google?: string };

/** `false` = kunci peranti tidak sepadan. Rekod yang sudah tiada dikira berjaya. */
export type PadamPemain = (id: string, hash: string) => Promise<boolean>;

/** Storan semua pemain, seperti yang dilihat oleh bilik dan laluan pemulihan. */
export interface StorPemain {
  buka(id: string, hash: string, look?: string): Promise<Profil | null>;
  selaras(
    id: string,
    hash: string,
    solo: LaporanSolo,
    hantar?: HantarSimpanan,
  ): Promise<HasilSelaras | KonflikAwan | "dipadam" | null>;
  kredit(id: string, serahan: Serahan): Promise<void>;
  beli(id: string, kenderaan: string): Promise<HasilBeli>;
  haus(id: string, m: HausMessage, spot: Titik | undefined): Promise<HasilHaus>;
  tetapkanKod(id: string, kodHash: string): Promise<void>;
  pulih(kodHash: string, hash: string): Promise<{ playerId: string; look?: string; google?: true } | null>;
}

export type BacaAwan = (id: string, hash: string, rev: number) => Promise<BacaanAwan | "dipadam" | null>;
