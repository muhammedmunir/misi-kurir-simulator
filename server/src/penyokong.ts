import { DurableObject } from "cloudflare:workers";
import { type BarisPenyokong, type RingkasanPenyokong, cariKod } from "@/bersama/penyokong";
import type { BarisSandaran } from "@/bersama/sandaran";

const TERAKHIR = "terakhir";

/** Satu objek yang menyimpan kod penyokong sahaja. Nama, e-mel dan jumlah sumbangan tidak pernah ditulis di sini. */
export class Penyokong extends DurableObject<unknown> {
  constructor(ctx: DurableObjectState, env: unknown) {
    super(ctx, env);
    ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS penyokong (kod TEXT PRIMARY KEY, masa INTEGER NOT NULL)");
  }

  maklum(teks: string): void {
    this.ctx.storage.kv.put(TERAKHIR, Date.now());
    for (const kod of cariKod(teks)) this.tambah(kod);
  }

  tambah(kod: string): void {
    this.ctx.storage.sql.exec("INSERT OR IGNORE INTO penyokong (kod, masa) VALUES (?, ?)", kod, Date.now());
  }

  buang(kod: string): void {
    this.ctx.storage.sql.exec("DELETE FROM penyokong WHERE kod = ?", kod);
  }

  ada(kod: string): boolean {
    return this.ctx.storage.sql.exec("SELECT kod FROM penyokong WHERE kod = ?", kod).toArray().length > 0;
  }

  ringkas(): Omit<RingkasanPenyokong, "laluan"> {
    return {
      terakhir: this.ctx.storage.kv.get<number>(TERAKHIR) ?? null,
      kod: this.ctx.storage.sql.exec<BarisPenyokong>("SELECT kod, masa FROM penyokong ORDER BY masa DESC").toArray(),
    };
  }

  sandar(): BarisSandaran[] {
    return this.ctx.storage.sql.exec<BarisSandaran>("SELECT * FROM penyokong").toArray();
  }

  pulih(baris: BarisSandaran[]): void {
    for (const b of baris)
      this.ctx.storage.sql.exec("INSERT OR IGNORE INTO penyokong (kod, masa) VALUES (?, ?)", b.kod, b.masa ?? 0);
  }
}

export const storPenyokong = (env: { PENYOKONG: DurableObjectNamespace<Penyokong> }) =>
  env.PENYOKONG.get(env.PENYOKONG.idFromName("semua"));
