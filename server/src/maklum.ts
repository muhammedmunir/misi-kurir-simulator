import { DurableObject } from "cloudflare:workers";
import { HAD_MAKLUM, type MaklumBalas, SIMPAN_MAKLUM_MS } from "@/bersama/maklum-kekal";

/** Satu objek yang menyimpan semua maklum balas pemain selama 12 bulan. */
export class Maklum extends DurableObject<unknown> {
  constructor(ctx: DurableObjectState, env: unknown) {
    super(ctx, env);
    ctx.storage.sql.exec(
      "CREATE TABLE IF NOT EXISTS maklum (id TEXT PRIMARY KEY, masa INTEGER NOT NULL, isi TEXT NOT NULL)",
    );
  }

  private async kemasTempoh() {
    const { sql } = this.ctx.storage;
    sql.exec("DELETE FROM maklum WHERE masa <= ?", Date.now() - SIMPAN_MAKLUM_MS);
    const { masa } = sql.exec<{ masa: number | null }>("SELECT MIN(masa) AS masa FROM maklum").one();
    if (masa === null) await this.ctx.storage.deleteAlarm();
    else await this.ctx.storage.setAlarm(masa + SIMPAN_MAKLUM_MS);
  }

  async tambah(entri: MaklumBalas): Promise<void> {
    const { sql } = this.ctx.storage;
    // Penghantaran yang diulang selepas ralat rangkaian membawa id yang sama.
    sql.exec(
      "INSERT OR IGNORE INTO maklum (id, masa, isi) VALUES (?, ?, ?)",
      entri.id,
      entri.createdAt,
      JSON.stringify(entri),
    );
    sql.exec("DELETE FROM maklum WHERE id NOT IN (SELECT id FROM maklum ORDER BY masa DESC LIMIT ?)", HAD_MAKLUM);
    await this.kemasTempoh();
  }

  senarai(): MaklumBalas[] {
    return this.ctx.storage.sql
      .exec<{ isi: string }>("SELECT isi FROM maklum ORDER BY masa DESC")
      .toArray()
      .map(({ isi }) => JSON.parse(isi));
  }

  async padam(id: string): Promise<void> {
    this.ctx.storage.sql.exec("DELETE FROM maklum WHERE id = ?", id);
    await this.kemasTempoh();
  }

  async alarm() {
    await this.kemasTempoh();
  }
}

export const storMaklum = (env: { MAKLUM: DurableObjectNamespace<Maklum> }) =>
  env.MAKLUM.get(env.MAKLUM.idFromName("semua"));
