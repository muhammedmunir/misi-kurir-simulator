import { DurableObject } from "cloudflare:workers";
import {
  BARIS_PAPAN,
  type Catatan,
  type Kedudukan,
  type Mod,
  type Papan,
  type RingkasanPapan,
  type Skor,
  type SkorPemilik,
  nomborMinggu,
  tamatMinggu,
} from "@/bersama/papan";
import type { BarisSandaran } from "@/bersama/sandaran";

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

  catat({ id, nama, wang, serahan = 1, solo = false }: Catatan): void {
    this.ctx.storage.sql.exec(
      `INSERT INTO skor (id, nama, wang, serahan, minggu, wang_minggu, serahan_minggu,
         wang_solo, serahan_solo, wang_minggu_solo, serahan_minggu_solo)
       VALUES (?1, ?2, ?3, ?4, ?5, ?3, ?4, ?6, ?7, ?6, ?7)
       ON CONFLICT (id) DO UPDATE SET
         nama = ?2, wang = wang + ?3, serahan = serahan + ?4,
         wang_solo = wang_solo + ?6, serahan_solo = serahan_solo + ?7,
         wang_minggu = CASE WHEN minggu = ?5 THEN wang_minggu ELSE 0 END + ?3,
         serahan_minggu = CASE WHEN minggu = ?5 THEN serahan_minggu ELSE 0 END + ?4,
         wang_minggu_solo = CASE WHEN minggu = ?5 THEN wang_minggu_solo ELSE 0 END + ?6,
         serahan_minggu_solo = CASE WHEN minggu = ?5 THEN serahan_minggu_solo ELSE 0 END + ?7,
         minggu = ?5`,
      id,
      nama,
      wang,
      serahan,
      nomborMinggu(Date.now()),
      solo ? wang : 0,
      solo ? serahan : 0,
    );
  }

  padam(id: string): void {
    this.ctx.storage.sql.exec("DELETE FROM skor WHERE id = ?", id);
  }

  baca(id: string | null, mod: Mod = "semua"): Papan {
    const now = Date.now();
    const { sql } = this.ctx.storage;
    // Nama lajur daripada senarai tetap ini sahaja, tidak pernah daripada permintaan.
    const lajur = (asas: string) =>
      mod === "semua" ? asas : mod === "solo" ? `${asas}_solo` : `(${asas} - ${asas}_solo)`;
    const senarai = (akhiran: "" | "_minggu", syarat: string, ...nilai: number[]) => {
      const wang = lajur(`wang${akhiran}`);
      const serahan = lajur(`serahan${akhiran}`);
      const dari = `FROM skor WHERE ${serahan} > 0${syarat}`;
      const atas = sql
        .exec<Skor>(
          `SELECT nama, ${wang} AS wang, ${serahan} AS serahan ${dari} ORDER BY ${wang} DESC LIMIT ?`,
          ...nilai,
          BARIS_PAPAN,
        )
        .toArray();
      const saya = sql
        .exec<Skor>(`SELECT nama, ${wang} AS wang, ${serahan} AS serahan ${dari} AND id = ?`, ...nilai, id)
        .toArray()[0];
      if (!saya) return { atas, saya: null };
      const { n } = sql.exec<{ n: number }>(`SELECT COUNT(*) AS n ${dari} AND ${wang} > ?`, ...nilai, saya.wang).one();
      const kedudukan: Kedudukan = { ...saya, tempat: n + 1 };
      return { atas, saya: kedudukan };
    };
    const minggu = senarai("_minggu", " AND minggu = ?", nomborMinggu(now));
    const semua = senarai("", "");
    return {
      minggu: minggu.atas,
      semua: semua.atas,
      saya: { minggu: minggu.saya, semua: semua.saya },
      tamat: tamatMinggu(now),
    };
  }

  /** Untuk halaman pemilik: nama yang melanggar terma boleh dibuang. */
  senaraiPemilik(): SkorPemilik[] {
    return this.ctx.storage.sql
      .exec<SkorPemilik>(
        `SELECT id, nama, wang, serahan,
           CASE WHEN minggu = ?1 THEN wang_minggu ELSE 0 END AS wangMinggu,
           CASE WHEN minggu = ?1 THEN serahan_minggu ELSE 0 END AS serahanMinggu
         FROM skor ORDER BY wang DESC LIMIT 200`,
        nomborMinggu(Date.now()),
      )
      .toArray();
  }

  sandar(): BarisSandaran[] {
    return this.ctx.storage.sql.exec<BarisSandaran>("SELECT * FROM skor").toArray();
  }

  /** Baris yang sudah wujud lebih baharu daripada sandaran, jadi ia dikekalkan. */
  pulih(baris: BarisSandaran[]): void {
    const lajur = [
      ...["id", "nama", "wang", "serahan", "minggu", "wang_minggu", "serahan_minggu"],
      ...["wang_solo", "serahan_solo", "wang_minggu_solo", "serahan_minggu_solo"],
    ];
    for (const b of baris)
      this.ctx.storage.sql.exec(
        `INSERT OR IGNORE INTO skor (${lajur.join(", ")}) VALUES (${lajur.map(() => "?").join(", ")})`,
        ...lajur.map((l) => b[l] ?? 0),
      );
  }

  ringkas(): RingkasanPapan {
    return this.ctx.storage.sql
      .exec<RingkasanPapan>(
        `SELECT COUNT(*) AS akaun, COALESCE(SUM(minggu = ?1 AND serahan_minggu > 0), 0) AS aktif,
           COALESCE(SUM(serahan), 0) AS serahan,
           COALESCE(SUM(CASE WHEN minggu = ?1 THEN serahan_minggu ELSE 0 END), 0) AS serahanMinggu
         FROM skor`,
        nomborMinggu(Date.now()),
      )
      .one();
  }
}

export const storPapan = (env: { PAPAN: DurableObjectNamespace<PapanPendahulu> }) =>
  env.PAPAN.get(env.PAPAN.idFromName("semua"));
