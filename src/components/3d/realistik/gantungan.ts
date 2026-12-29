/** Gantungan ringkas: badan menunduk ketika brek, mendongak ketika memecut dan berhayun di jalan tidak rata. */
class Pegas {
  nilai = 0;
  private halaju = 0;
  constructor(
    private readonly w: number,
    private readonly redam: number,
  ) {}
  kemas(dt: number, sasaran: number) {
    // Euler separa tersirat dalam langkah kecil supaya kekal stabil pada FPS rendah.
    const n = Math.ceil(dt / 0.012);
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      this.halaju += (this.w * this.w * (sasaran - this.nilai) - 2 * this.redam * this.w * this.halaju) * h;
      this.nilai += this.halaju * h;
    }
    return this.nilai;
  }
}

const had = (v: number, m: number) => Math.max(-m, Math.min(m, v));

export class Gantungan {
  angguk = 0;
  golek = 0;
  naik = 0;
  private jarak = 0;
  private lajuLama = 0;
  private pecutan = 0;
  private readonly pegasAngguk: Pegas;
  private readonly pegasGolek: Pegas;
  private readonly pegasNaik: Pegas;

  constructor(private readonly kereta: boolean) {
    const w = kereta ? 8.5 : 11;
    this.pegasAngguk = new Pegas(w, 0.42);
    this.pegasGolek = new Pegas(w * 0.9, 0.5);
    this.pegasNaik = new Pegas(w * 1.3, 0.35);
  }

  kemas(dt: number, laju: number, kemudi: number) {
    if (dt <= 0) return;
    const mentah = had((laju - this.lajuLama) / dt, 14);
    this.lajuLama = laju;
    this.pecutan += (mentah - this.pecutan) * (1 - Math.exp(-14 * dt));
    this.jarak += Math.abs(laju) * dt;
    const s = this.jarak;
    const bergerak = Math.min(1, Math.abs(laju) / 9);
    const jalan = Math.sin(s * 1.9) * 0.5 + Math.sin(s * 0.73 + 1.3) * 0.8 + Math.sin(s * 4.7) * 0.22;
    const lawan = Math.cos(s * 1.37) * 0.6 + Math.sin(s * 3.1 + 0.4) * 0.3;
    this.angguk = had(
      this.pegasAngguk.kemas(dt, -this.pecutan * (this.kereta ? 0.0062 : 0.0088) + lawan * 0.0022 * bergerak),
      this.kereta ? 0.06 : 0.085,
    );
    // Kereta senget keluar selekoh: kemudi positif ialah kanan, jadi sisi kiri turun (putaran z negatif).
    // Motor sudah condong melalui fizik asal.
    this.golek = this.kereta
      ? had(this.pegasGolek.kemas(dt, -kemudi * Math.min(1, Math.abs(laju) / 8) * 0.032), 0.05)
      : 0;
    this.naik = had(this.pegasNaik.kemas(dt, jalan * 0.0045 * bergerak), 0.02);
  }
}
