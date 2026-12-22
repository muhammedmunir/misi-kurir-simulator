/** Kucing, ayam dan merpati: bila ia berjalan, berehat, lari atau terbang. Tiada kesan pada permainan. */
export type JenisHaiwan = "kucing" | "ayam" | "merpati";
export type Tingkah = "rehat" | "jalan" | "lari" | "terbang";

export interface Haiwan {
  jenis: JenisHaiwan;
  rumah: { x: number; z: number; r: number };
  x: number;
  z: number;
  /** Tinggi di atas tanah; hanya merpati terbang. */
  y: number;
  arah: number;
  laju: number;
  /** Fasa langkah atau kepakan (rad). */
  fasa: number;
  tingkah: Tingkah;
  /** Baki masa tingkah semasa (s). */
  baki: number;
  /** 0–1: menunduk mematuk tanah. */
  patuk: number;
  sasar: { x: number; z: number };
}

/** `takut`: jarak mula lari daripada pemain berjalan; pemain yang laju ditakuti dari lebih jauh. */
export const SIFAT = {
  kucing: { jalan: 0.55, lari: 4.2, takut: 2.1, langkah: 0.34 },
  ayam: { jalan: 0.35, lari: 2.6, takut: 2.6, langkah: 0.24 },
  merpati: { jalan: 0.28, lari: 5.5, takut: 4.2, langkah: 0.1 },
} as const;

export function buatHaiwan(jenis: JenisHaiwan, rumah: Haiwan["rumah"], rng: () => number): Haiwan {
  const a = rng() * Math.PI * 2;
  const d = Math.sqrt(rng()) * rumah.r;
  const [x, z] = [rumah.x + Math.sin(a) * d, rumah.z + Math.cos(a) * d];
  return {
    jenis,
    rumah,
    x,
    z,
    y: 0,
    arah: rng() * Math.PI * 2,
    laju: 0,
    fasa: rng() * 6,
    tingkah: "rehat",
    baki: rng() * 5,
    patuk: 0,
    sasar: { x, z },
  };
}

interface Dunia {
  pemain: { x: number; z: number; laju: number };
  /** Tolak titik keluar daripada dinding dan perabot. */
  tolak: (x: number, z: number) => { x: number; z: number; hit: boolean };
  rng: () => number;
}

const pusing = (dari: number, ke: number) => Math.atan2(Math.sin(ke - dari), Math.cos(ke - dari));

function pilihSasaran(h: Haiwan, { pemain, rng }: Dunia, menjauh: boolean) {
  let terbaik = -1;
  for (let i = 0; i < 5; i++) {
    const a = rng() * Math.PI * 2;
    const d = Math.sqrt(rng()) * h.rumah.r;
    const [x, z] = [h.rumah.x + Math.sin(a) * d, h.rumah.z + Math.cos(a) * d];
    const nilai = menjauh ? Math.hypot(x - pemain.x, z - pemain.z) : rng();
    if (nilai <= terbaik) continue;
    terbaik = nilai;
    h.sasar = { x, z };
  }
}

export function langkahHaiwan(h: Haiwan, dt: number, dunia: Dunia): void {
  const sifat = SIFAT[h.jenis];
  const { pemain, rng } = dunia;
  const jauh = Math.hypot(h.x - pemain.x, h.z - pemain.z);
  h.baki -= dt;
  const takut = jauh < sifat.takut + Math.max(0, pemain.laju - 2) * 0.55;
  if (takut && h.tingkah !== "lari" && h.tingkah !== "terbang") {
    h.tingkah = h.jenis === "merpati" ? "terbang" : "lari";
    h.baki = h.jenis === "merpati" ? 3.2 + rng() * 1.6 : 1.4 + rng();
    pilihSasaran(h, dunia, true);
  }
  const jarak = Math.hypot(h.sasar.x - h.x, h.sasar.z - h.z);
  if (h.tingkah === "terbang") {
    // Kekal di udara sehingga tempat mendarat selamat.
    if (h.baki < 0 && jauh < sifat.takut + 3) h.baki = 0.8;
    if (h.baki < 0 && h.y <= 0.001) h.tingkah = "rehat";
  } else if (h.baki < 0 || (h.tingkah !== "rehat" && jarak < 0.15)) {
    const berehat = h.tingkah === "rehat";
    h.tingkah = berehat ? "jalan" : "rehat";
    h.baki = berehat ? 3 + rng() * 5 : (h.jenis === "kucing" ? 6 : 1.2) + rng() * (h.jenis === "kucing" ? 14 : 3);
    if (berehat) pilihSasaran(h, dunia, false);
  }
  const udara = h.tingkah === "terbang";
  const turun = udara && h.baki < 0;
  const sasarLaju =
    h.tingkah === "rehat" || jarak < 0.05
      ? udara && !turun
        ? sifat.lari * 0.6
        : 0
      : h.tingkah === "jalan"
        ? sifat.jalan
        : udara
          ? Math.min(sifat.lari, turun ? jarak * 1.6 + 0.3 : sifat.lari)
          : sifat.lari;
  h.laju += (sasarLaju - h.laju) * Math.min(1, dt * (h.tingkah === "jalan" ? 5 : 9));
  const tuju = Math.atan2(h.sasar.x - h.x, h.sasar.z - h.z);
  // Di udara burung berpusing mengelilingi tempat mendarat.
  const kehendak = udara && !turun && jarak < 4 ? h.arah + 1.1 : tuju;
  if (h.laju > 0.03)
    h.arah += Math.max(-1, Math.min(1, pusing(h.arah, kehendak))) * Math.min(1, dt * (udara ? 3.2 : 7));
  h.x += Math.sin(h.arah) * h.laju * dt;
  h.z += Math.cos(h.arah) * h.laju * dt;
  if (udara) {
    const tinggi = turun ? 0 : 3.4;
    h.y += Math.max(-1.9, Math.min(2.8, (tinggi - h.y) * 2.4)) * dt;
    if (turun && h.y < 0.03) h.y = 0;
    h.fasa += dt * (turun ? 30 : 46);
  } else {
    h.y = 0;
    const p = dunia.tolak(h.x, h.z);
    if (p.hit) {
      h.x = p.x;
      h.z = p.z;
      if (h.tingkah === "jalan") h.baki = 0;
    }
    h.fasa += (h.laju / sifat.langkah) * Math.PI * dt;
  }
  const mematuk = h.jenis !== "kucing" && h.tingkah === "rehat" && Math.sin(h.baki * 2.1 + h.rumah.x) > -0.2;
  h.patuk += ((mematuk ? 1 : 0) - h.patuk) * Math.min(1, dt * 7);
}
