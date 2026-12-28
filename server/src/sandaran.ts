import { DurableObject } from "cloudflare:workers";
import { BAHAGIAN_MAKS, type StatusSandaran, bacaTetapan, kunciSandaran, panggilSandaran } from "@/bersama/sandaran";
import { type Kiraan, storKiraan } from "./kiraan";
import { type Maklum, storMaklum } from "./maklum";
import { type PapanPendahulu, storPapan } from "./papan";
import type { Pemain } from "./pemain";
import { type Penyokong, storPenyokong } from "./penyokong";

type Env = {
  PEMAIN: DurableObjectNamespace<Pemain>;
  PAPAN: DurableObjectNamespace<PapanPendahulu>;
  MAKLUM: DurableObjectNamespace<Maklum>;
  KIRAAN: DurableObjectNamespace<Kiraan>;
  PENYOKONG: DurableObjectNamespace<Penyokong>;
  /** Rahsia Worker (JSON `TetapanSandaran`) yang ditetapkan oleh `scripts/kunci-sandaran.ts`; tanpanya tiada apa-apa dihantar. */
  TETAPAN_SANDARAN?: string;
};

const STATUS = "status";
/** Cron berjalan setiap jam, jadi kegagalan dicuba semula sejam kemudian tanpa menghantar dua kali sehari. */
const JARAK_MS = 23 * 60 * 60 * 1000;
const LENGKAP_SEKALI = 300;

/** Satu objek yang memegang salinan semua rekod pemain, kerana objek `Pemain` tidak boleh disenaraikan. */
export class Sandaran extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS pemain (id TEXT PRIMARY KEY, rekod TEXT NOT NULL)");
  }

  /** `null` = pemain memadam rekodnya. */
  salin(id: string, rekod: string | null): void {
    const { sql } = this.ctx.storage;
    if (rekod === null) sql.exec("DELETE FROM pemain WHERE id = ?", id);
    else
      sql.exec("INSERT INTO pemain (id, rekod) VALUES (?1, ?2) ON CONFLICT (id) DO UPDATE SET rekod = ?2", id, rekod);
  }

  status(): StatusSandaran {
    return this.ctx.storage.kv.get<StatusSandaran>(STATUS) ?? { berjaya: null, ralat: null };
  }

  ringkas(): StatusSandaran & { had: number; google: number } {
    const { google } = this.ctx.storage.sql
      .exec<{ google: number }>(
        "SELECT COUNT(*) AS google FROM pemain WHERE json_extract(rekod, '$.google') IS NOT NULL",
      )
      .one();
    return { ...this.status(), had: BAHAGIAN_MAKS, google };
  }

  /** Pemain yang direkodkan sebelum sandaran wujud belum pernah menghantar salinannya sendiri. */
  private async lengkapkan(ids: string[]) {
    const ada = new Set(
      this.ctx.storage.sql
        .exec<{ id: string }>("SELECT id FROM pemain")
        .toArray()
        .map((b) => b.id),
    );
    for (const id of ids.filter((x) => !ada.has(x)).slice(0, LENGKAP_SEKALI)) {
      const rekod = await this.env.PEMAIN.get(this.env.PEMAIN.idFromName(id)).salinan();
      if (rekod) this.salin(id, rekod);
    }
  }

  async jalankan(): Promise<void> {
    const tetapan = bacaTetapan(this.env.TETAPAN_SANDARAN);
    const { berjaya, bahagian } = this.status();
    const masa = Date.now();
    if (!tetapan || (berjaya !== null && masa - berjaya < JARAK_MS)) return;
    try {
      const [skor, maklum, hari, penyokong] = await Promise.all([
        storPapan(this.env).sandar(),
        storMaklum(this.env).sandar(),
        storKiraan(this.env).sandar(),
        storPenyokong(this.env).sandar(),
      ]);
      await this.lengkapkan(skor.map((s) => String(s.id)));
      const pemain = this.ctx.storage.sql
        .exec<{ id: string; rekod: string }>("SELECT id, rekod FROM pemain ORDER BY id")
        .toArray();
      const isi = { pemain, skor, maklum, hari, penyokong };
      const semua = await kunciSandaran(tetapan, crypto.randomUUID(), masa, isi);
      for (const hantar of semua) await panggilSandaran(tetapan, { hantar }, fetch);
      this.ctx.storage.kv.put(STATUS, { berjaya: masa, ralat: null, bahagian: semua.length } satisfies StatusSandaran);
    } catch (ralat) {
      const mesej = ralat instanceof Error ? ralat.message.slice(0, 120) : "tidak diketahui";
      this.ctx.storage.kv.put(STATUS, { berjaya, ralat: mesej, bahagian } satisfies StatusSandaran);
    }
  }
}

export const storSandaran = (env: { SANDARAN: DurableObjectNamespace<Sandaran> }) =>
  env.SANDARAN.get(env.SANDARAN.idFromName("semua"));
