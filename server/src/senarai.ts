import { DurableObject } from "cloudflare:workers";
import { type BilikAwam, type RingkasanAwam, SenaraiAwam } from "@/bersama/senarai-awam";

const KUNCI = "senarai";

/** Direktori tunggal bilik awam. */
export class Senarai extends DurableObject<unknown> {
  private readonly senarai: SenaraiAwam;

  constructor(ctx: DurableObjectState, env: unknown) {
    super(ctx, env);
    this.senarai = new SenaraiAwam(ctx.storage.kv.get<BilikAwam[]>(KUNCI));
  }

  private simpan() {
    this.ctx.storage.kv.put(KUNCI, this.senarai.snapshot());
  }

  pilih(): string | null {
    const code = this.senarai.pilih(Date.now());
    this.simpan();
    return code;
  }
  tambah(code: string): void {
    this.senarai.tambah(code, Date.now());
    this.simpan();
  }
  lapor(code: string, pemain: number): void {
    this.senarai.lapor(code, pemain, Date.now());
    this.simpan();
  }
  ringkas(): RingkasanAwam {
    return this.senarai.ringkas(Date.now());
  }
  buang(code: string): void {
    this.senarai.buang(code);
    this.simpan();
  }
}

export const senaraiAwam = (env: { SENARAI: DurableObjectNamespace<Senarai> }) =>
  env.SENARAI.get(env.SENARAI.idFromName("awam"));
