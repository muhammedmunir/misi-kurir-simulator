import { DurableObject } from "cloudflare:workers";
import {
  type BarisHari,
  type BarisPetak,
  type Denyut,
  HARI_MS,
  HARI_PETAK,
  HARI_SIRI,
  type RingkasanKiraan,
  SELANG_DENYUT_MS,
  nomborHari,
  nomborPetak,
  ringkasKiraan,
} from "@/bersama/kiraan";
import type { BarisSandaran } from "@/bersama/sandaran";

/** Satu objek yang menyimpan jumlah pemain setiap hari. Tiada nombor pemain, nama atau alamat IP. */
export class Kiraan extends DurableObject<unknown> {
  constructor(ctx: DurableObjectState, env: unknown) {
    super(ctx, env);
    ctx.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS hari (
        hari INTEGER PRIMARY KEY, pemain INTEGER NOT NULL, minggu INTEGER NOT NULL,
        bulan INTEGER NOT NULL, baharu INTEGER NOT NULL, telefon INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS petak (petak INTEGER PRIMARY KEY, solo INTEGER NOT NULL, bersama INTEGER NOT NULL);
    `);
  }

  catat(d: Denyut): void {
    const { sql } = this.ctx.storage;
    const now = Date.now();
    sql.exec(
      `INSERT INTO petak (petak, solo, bersama) VALUES (?1, ?2, ?3)
       ON CONFLICT (petak) DO UPDATE SET solo = solo + ?2, bersama = bersama + ?3`,
      nomborPetak(now),
      d.mod === "solo" ? 1 : 0,
      d.mod === "bersama" ? 1 : 0,
    );
    if (!d.hari) return;
    sql.exec(
      `INSERT INTO hari (hari, pemain, minggu, bulan, baharu, telefon) VALUES (?1, 1, ?2, ?3, ?4, ?5)
       ON CONFLICT (hari) DO UPDATE SET pemain = pemain + 1, minggu = minggu + ?2, bulan = bulan + ?3,
         baharu = baharu + ?4, telefon = telefon + ?5`,
      nomborHari(now),
      Number(d.minggu),
      Number(d.bulan),
      Number(d.baharu),
      Number(d.telefon),
    );
    sql.exec("DELETE FROM petak WHERE petak < ?", nomborPetak(now) - (HARI_PETAK * HARI_MS) / SELANG_DENYUT_MS);
  }

  sandar(): BarisSandaran[] {
    return this.ctx.storage.sql.exec<BarisSandaran>("SELECT * FROM hari").toArray();
  }

  pulih(baris: BarisSandaran[]): void {
    for (const b of baris)
      this.ctx.storage.sql.exec(
        "INSERT OR IGNORE INTO hari (hari, pemain, minggu, bulan, baharu, telefon) VALUES (?, ?, ?, ?, ?, ?)",
        ...["hari", "pemain", "minggu", "bulan", "baharu", "telefon"].map((l) => b[l] ?? 0),
      );
  }

  ringkas(): RingkasanKiraan {
    const { sql } = this.ctx.storage;
    const now = Date.now();
    const jumlah = sql
      .exec<{ pemain: number; mula: number | null }>(
        "SELECT COALESCE(SUM(baharu), 0) AS pemain, MIN(hari) AS mula FROM hari",
      )
      .one();
    return ringkasKiraan(
      sql.exec<BarisHari>("SELECT * FROM hari WHERE hari > ?", nomborHari(now) - HARI_SIRI).toArray(),
      sql.exec<BarisPetak>("SELECT * FROM petak").toArray(),
      jumlah,
      now,
    );
  }
}

export const storKiraan = (env: { KIRAAN: DurableObjectNamespace<Kiraan> }) =>
  env.KIRAAN.get(env.KIRAAN.idFromName("semua"));
