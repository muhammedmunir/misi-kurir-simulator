import { DurableObject } from "cloudflare:workers";
import { HAD_MAKLUM, type MaklumBalas, SIMPAN_MAKLUM_MS } from "@/bersama/maklum-kekal";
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
  }

  private async kemasTempoh() {
    const { sql } = this.ctx.storage;
    const had = Date.now() - SIMPAN_MAKLUM_MS;
    const tertua = () => sql.exec<{ masa: number | null }>("SELECT MIN(masa) AS masa FROM maklum").one().masa;
    let masa = tertua();
    if (masa !== null && masa <= had) {
      sql.exec("DELETE FROM maklum WHERE masa <= ?", had);
      this.jumlah = undefined;
      masa = tertua();
    }
    if (masa === null) await this.ctx.storage.deleteAlarm();
    else await this.ctx.storage.setAlarm(masa + SIMPAN_MAKLUM_MS);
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
      this.jumlah = HAD_MAKLUM;
    }
    await this.kemasTempoh();
    return true;
  }

  senarai(): MaklumBalas[] {
    return this.ctx.storage.sql
      .exec<{ isi: string }>("SELECT isi FROM maklum ORDER BY masa DESC")
      .toArray()
      .map(({ isi }) => JSON.parse(isi));
  }

  async padam(id: string): Promise<void> {
    this.ctx.storage.sql.exec("DELETE FROM maklum WHERE id = ?", id);
    this.jumlah = undefined;
    await this.kemasTempoh();
  }

  async alarm() {
    await this.kemasTempoh();
  }
}

export const storMaklum = (env: { MAKLUM: DurableObjectNamespace<Maklum> }) =>
  env.MAKLUM.get(env.MAKLUM.idFromName("semua"));
