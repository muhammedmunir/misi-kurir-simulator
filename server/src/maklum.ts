import { DurableObject } from "cloudflare:workers";
import { HAD_MAKLUM, type MaklumBalas, type MaklumPemilik, SIMPAN_MAKLUM_MS } from "@/bersama/maklum-kekal";
import type { BarisSandaran } from "@/bersama/sandaran";
import { createLimiter } from "@/online/limiter";

/** Banjir ditolak supaya ia tidak menolak keluar maklum balas lama. */
const HAD_SEHARI = 200;

/** Satu objek yang menyimpan semua maklum balas pemain selama 12 bulan. */
export class Maklum extends DurableObject<unknown> {
  private readonly harian = createLimiter({ limit: HAD_SEHARI, windowMs: 24 * 60 * 60 * 1000 });
  /** Dikira sekali apabila perlu, kerana COUNT mengimbas seluruh jadual. */
  private jumlah?: number;

  constructor(ctx: DurableObjectState, env: unknown) {
    super(ctx, env);
    ctx.storage.sql.exec(
      "CREATE TABLE IF NOT EXISTS maklum (id TEXT PRIMARY KEY, masa INTEGER NOT NULL, isi TEXT NOT NULL)",
    );
    ctx.storage.sql.exec("CREATE INDEX IF NOT EXISTS maklum_masa ON maklum (masa)");
    // Entri yang sudah diuruskan oleh pemilik.
    ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS selesai (id TEXT PRIMARY KEY)");
  }

  private async kemasTempoh() {
    const { sql } = this.ctx.storage;
    const had = Date.now() - SIMPAN_MAKLUM_MS;
    const tertua = () => sql.exec<{ masa: number | null }>("SELECT MIN(masa) AS masa FROM maklum").one().masa;
    let masa = tertua();
    if (masa !== null && masa <= had) {
      sql.exec("DELETE FROM maklum WHERE masa <= ?", had);
      this.buangTanda();
      this.jumlah = undefined;
      masa = tertua();
    }
    if (masa === null) await this.ctx.storage.deleteAlarm();
    else await this.ctx.storage.setAlarm(masa + SIMPAN_MAKLUM_MS);
  }

  private buangTanda() {
    this.ctx.storage.sql.exec("DELETE FROM selesai WHERE id NOT IN (SELECT id FROM maklum)");
  }

  /** `false` = had harian dicapai. */
  async tambah(entri: MaklumBalas): Promise<boolean> {
    const { sql } = this.ctx.storage;
    // Penghantaran yang diulang selepas ralat rangkaian membawa id yang sama.
    if (sql.exec("SELECT id FROM maklum WHERE id = ?", entri.id).toArray().length) return true;
    if (!this.harian.hit("semua", Date.now())) return false;
    sql.exec("INSERT INTO maklum (id, masa, isi) VALUES (?, ?, ?)", entri.id, entri.createdAt, JSON.stringify(entri));
    this.jumlah =
      this.jumlah === undefined ? sql.exec<{ n: number }>("SELECT COUNT(*) AS n FROM maklum").one().n : this.jumlah + 1;
    if (this.jumlah > HAD_MAKLUM) {
      sql.exec(
        "DELETE FROM maklum WHERE id IN (SELECT id FROM maklum ORDER BY masa LIMIT ?)",
        this.jumlah - HAD_MAKLUM,
      );
      this.buangTanda();
      this.jumlah = HAD_MAKLUM;
    }
    await this.kemasTempoh();
    return true;
  }

  senarai(): MaklumPemilik[] {
    return this.ctx.storage.sql
      .exec<{ isi: string; selesai: string | null }>(
        "SELECT isi, selesai.id AS selesai FROM maklum LEFT JOIN selesai ON selesai.id = maklum.id ORDER BY masa DESC",
      )
      .toArray()
      .map(({ isi, selesai }) => ({ ...(JSON.parse(isi) as MaklumBalas), selesai: selesai !== null }));
  }

  sandar(): BarisSandaran[] {
    return this.ctx.storage.sql
      .exec<BarisSandaran>(
        "SELECT maklum.id, masa, isi, selesai.id IS NOT NULL AS selesai FROM maklum LEFT JOIN selesai ON selesai.id = maklum.id",
      )
      .toArray();
  }

  async pulih(baris: BarisSandaran[]): Promise<void> {
    const { sql } = this.ctx.storage;
    for (const b of baris) {
      sql.exec("INSERT OR IGNORE INTO maklum (id, masa, isi) VALUES (?, ?, ?)", b.id, b.masa, b.isi);
      if (b.selesai) sql.exec("INSERT OR IGNORE INTO selesai (id) VALUES (?)", b.id);
    }
    this.jumlah = undefined;
    // Entri yang tamat tempoh selepas sandaran dibuat dibuang semula di sini.
    await this.kemasTempoh();
  }

  tandakan(id: string, selesai: boolean): void {
    this.ctx.storage.sql.exec(
      selesai
        ? "INSERT OR IGNORE INTO selesai (id) SELECT id FROM maklum WHERE id = ?"
        : "DELETE FROM selesai WHERE id = ?",
      id,
    );
  }

  async padam(id: string): Promise<void> {
    this.ctx.storage.sql.exec("DELETE FROM maklum WHERE id = ?", id);
    this.buangTanda();
    this.jumlah = undefined;
    await this.kemasTempoh();
  }

  async alarm() {
    await this.kemasTempoh();
  }
}

export const storMaklum = (env: { MAKLUM: DurableObjectNamespace<Maklum> }) =>
  env.MAKLUM.get(env.MAKLUM.idFromName("semua"));
