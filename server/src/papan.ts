import { DurableObject } from "cloudflare:workers";
import {
  BARIS_PAPAN,
  type Catatan,
  type Kedudukan,
  type Papan,
  type Skor,
  nomborMinggu,
  tamatMinggu,
} from "@/bersama/papan";

/** Satu objek yang menyimpan jumlah serahan setiap pemain online. */
export class PapanPendahulu extends DurableObject<unknown> {
  constructor(ctx: DurableObjectState, env: unknown) {
    super(ctx, env);
    ctx.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS skor (
        id TEXT PRIMARY KEY, nama TEXT NOT NULL,
        wang INTEGER NOT NULL, serahan INTEGER NOT NULL,
        minggu INTEGER NOT NULL, wang_minggu INTEGER NOT NULL, serahan_minggu INTEGER NOT NULL,
        wang_solo INTEGER NOT NULL DEFAULT 0, serahan_solo INTEGER NOT NULL DEFAULT 0,
        wang_minggu_solo INTEGER NOT NULL DEFAULT 0, serahan_minggu_solo INTEGER NOT NULL DEFAULT 0
      );
      CREATE INDEX IF NOT EXISTS skor_semua ON skor (wang DESC);
      CREATE INDEX IF NOT EXISTS skor_minggu ON skor (minggu, wang_minggu DESC);
    `);
  }

  catat({ id, nama, wang }: Catatan): void {
    this.ctx.storage.sql.exec(
      `INSERT INTO skor (id, nama, wang, serahan, minggu, wang_minggu, serahan_minggu) VALUES (?1, ?2, ?3, 1, ?4, ?3, 1)
       ON CONFLICT (id) DO UPDATE SET
         nama = ?2, wang = wang + ?3, serahan = serahan + 1,
         wang_minggu = CASE WHEN minggu = ?4 THEN wang_minggu + ?3 ELSE ?3 END,
         serahan_minggu = CASE WHEN minggu = ?4 THEN serahan_minggu + 1 ELSE 1 END,
         minggu = ?4`,
      id,
      nama,
      wang,
      nomborMinggu(Date.now()),
    );
  }

  padam(id: string): void {
    this.ctx.storage.sql.exec("DELETE FROM skor WHERE id = ?", id);
  }

  baca(id: string | null): Papan {
    const now = Date.now();
    const minggu = nomborMinggu(now);
    const { sql } = this.ctx.storage;
    const satu = (baris: Kedudukan[]) => baris[0] ?? null;
    return {
      minggu: sql
        .exec<Skor>(
          "SELECT nama, wang_minggu AS wang, serahan_minggu AS serahan FROM skor WHERE minggu = ? ORDER BY wang_minggu DESC LIMIT ?",
          minggu,
          BARIS_PAPAN,
        )
        .toArray(),
      semua: sql.exec<Skor>("SELECT nama, wang, serahan FROM skor ORDER BY wang DESC LIMIT ?", BARIS_PAPAN).toArray(),
      saya: {
        minggu: satu(
          sql
            .exec<Kedudukan>(
              `SELECT nama, wang_minggu AS wang, serahan_minggu AS serahan,
                 (SELECT COUNT(*) FROM skor b WHERE b.minggu = a.minggu AND b.wang_minggu > a.wang_minggu) + 1 AS tempat
               FROM skor a WHERE id = ? AND minggu = ?`,
              id,
              minggu,
            )
            .toArray(),
        ),
        semua: satu(
          sql
            .exec<Kedudukan>(
              `SELECT nama, wang, serahan, (SELECT COUNT(*) FROM skor b WHERE b.wang > a.wang) + 1 AS tempat
               FROM skor a WHERE id = ?`,
              id,
            )
            .toArray(),
        ),
      },
      tamat: tamatMinggu(now),
    };
  }

  /** Untuk halaman pemilik: nama yang melanggar terma boleh dibuang. */
  senaraiPemilik(): (Skor & { id: string })[] {
    return this.ctx.storage.sql
      .exec<Skor & { id: string }>("SELECT id, nama, wang, serahan FROM skor ORDER BY wang DESC LIMIT 200")
      .toArray();
  }
}

export const storPapan = (env: { PAPAN: DurableObjectNamespace<PapanPendahulu> }) =>
  env.PAPAN.get(env.PAPAN.idFromName("semua"));
