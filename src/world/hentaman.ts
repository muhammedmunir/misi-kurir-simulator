/**
 * Akibat pelanggaran (Pelan 019): logik tulen. Kuasa hentaman ialah komponen laju yang menghala tepat ke arah benda
 * yang dilanggar, jadi bergesel di sisi pada kelajuan tinggi masih hentaman kecil.
 */
export type Sasaran = "benda" | "kenderaan" | "orang";
export type Tahap = "sentuh" | "goyang" | "jatuh";
export type JenisKenderaan = "basikal" | "motor" | "kereta" | "van" | "lori";

/** Had bawah (km/j) bagi hentaman yang dikira dan yang menjatuhkan. Basikal permulaan hanya mencapai 23 km/j:
 * ia jatuh apabila dilanggarkan hampir tepat pada laju penuh, dan selain itu hanya bergoyang. */
const HAD: Record<"basikal" | "lain", { goyang: number; jatuh: number; penuh: number }> = {
  basikal: { goyang: 9, jatuh: 20, penuh: 36 },
  lain: { goyang: 12, jatuh: 34, penuh: 80 },
};
/** Badan orang menyerap sebahagian hentaman, jadi penunggang lebih jarang terjatuh. */
const SERAP: Record<Sasaran, number> = { benda: 1, kenderaan: 1, orang: 0.7 };
/** Keadaan kenderaan tidak turun lebih rendah daripada ini akibat langgar: pemain sentiasa sampai ke bengkel. */
export const KEADAAN_MINIMUM = 5;

/** Laju (km/j) yang menjatuhkan pejalan kaki. Setiap orang yang jatuh ada akibatnya, walaupun motor hampir tidak terusik. */
export const JATUH_ORANG = 9;

const antara = (x: number, a: number, b: number) => Math.min(1, Math.max(0, (x - a) / (b - a)));

/** Komponen laju (km/j) ke arah benda; `n` ialah arah tolakan keluar yang tidak perlu dinormalkan. */
export function kuasaHentaman(v: { x: number; z: number }, n: { x: number; z: number }): number {
  const panjang = Math.hypot(n.x, n.z);
  // Badan tersepit antara dua dinding tidak mempunyai arah tolakan: seluruh laju dikira.
  if (panjang < 1e-6) return Math.hypot(v.x, v.z) * 3.6;
  return Math.max(0, (-(v.x * n.x + v.z * n.z) / panjang) * 3.6);
}

/** Kadar (rad/s) kenderaan yang bersentuhan dipusing selari dengan benda itu. */
const KADAR_GESEL = 2.4;
/** Kurang daripada ini (komponen selari) kenderaan menghadap hampir tepat ke benda; stereng memilih sisinya dahulu. */
const TEPAT = 0.2;

/**
 * Tayar yang menyentuh bucu kereta atau pagar pada laju rendah menggelongsor di sisinya, bukan melekat. Memulangkan
 * arah dan laju baharu; `n` ialah arah tolakan keluar dan `kanan` stereng pemandu (+ ke kanan). Roda dua yang tepat pada
 * tiang dilepaskan ke sisi terdekat; kereta berhenti, supaya van tidak menyelit ke dalam pintu gudang.
 */
export function gelongsor(
  heading: number,
  speed: number,
  n: { x: number; z: number },
  kanan: number,
  dt: number,
  duaRoda = false,
): { heading: number; speed: number } {
  const panjang = Math.hypot(n.x, n.z);
  const fx = Math.sin(heading);
  const fz = Math.cos(heading);
  const masuk = panjang < 1e-6 ? 0 : -(fx * n.x + fz * n.z) / panjang;
  if (speed <= 0 || masuk <= 0) return { heading, speed };
  // Kiri bagi arah hadapan (x, z) ialah (z, −x); positif bermaksud benda itu lebih mudah dilepasi dari kiri.
  const selari = (fz * n.x - fx * n.z) / panjang;
  const sisi =
    Math.abs(selari) >= TEPAT
      ? Math.sign(selari)
      : Math.abs(kanan) > 0.15
        ? -Math.sign(kanan)
        : duaRoda
          ? Math.sign(selari)
          : 0;
  const baki = Math.asin(Math.min(1, masuk));
  const pusing = sisi === 0 ? 0 : Math.min(baki, KADAR_GESEL * dt);
  return {
    heading: heading + sisi * pusing,
    speed: speed * (sisi === 0 ? 0.5 : Math.sqrt(1 - Math.min(1, masuk) ** 2)),
  };
}

/** Tahap hentaman dan mata keadaan kenderaan yang hilang. */
export function nilaiHentaman(
  kmj: number,
  jenis: JenisKenderaan,
  sasaran: Sasaran = "benda",
): { tahap: Tahap; rosak: number } {
  const had = HAD[jenis === "basikal" ? "basikal" : "lain"];
  const goyang = sasaran === "orang" ? JATUH_ORANG : had.goyang;
  if (kmj < goyang) return { tahap: "sentuh", rosak: 0 };
  const kuat = kmj * SERAP[sasaran];
  if (kuat < had.jatuh)
    return { tahap: "goyang", rosak: Math.round(1 + 5 * antara(Math.max(kuat, goyang), goyang, had.jatuh)) };
  return { tahap: "jatuh", rosak: Math.round(10 + 15 * antara(kuat, had.jatuh, had.penuh)) };
}

/** Reputasi dan wang. `kali` ialah bilangan orang yang sudah dilanggar pada hari yang sama. */
export function akibatLanggar(sasaran: Sasaran, tahap: Tahap, kali = 0): { reputasi: number; bayar: number } {
  if (tahap === "sentuh" || sasaran === "benda") return { reputasi: 0, bayar: 0 };
  if (sasaran === "orang") return kali > 0 ? { reputasi: -5, bayar: 15 } : { reputasi: -3, bayar: 10 };
  return tahap === "goyang" ? { reputasi: -1, bayar: 5 } : { reputasi: -2, bayar: 15 };
}

/** Masa (s) penunggang tercampak, terbaring dan bangun. Klip jatuh dan bangun dimainkan mengikut had ini. */
export const JATUH = { tercampak: 1.2, baring: 1.55, tamat: 3.05 } as const;

/** Klip dan masa di dalamnya bagi orang yang jatuh, dikongsi oleh kurier dan pejalan kaki. */
export function klipJatuh(t: number): { klip: "jatuh" | "bangun"; t: number } {
  if (t < JATUH.baring) return { klip: "jatuh", t: Math.min(t, JATUH.tercampak) };
  return { klip: "bangun", t: t - JATUH.baring };
}

/** Tubuh rebah 0 (berdiri) hingga 1 (di atas jalan), untuk watak tanpa klip jatuh dan bagi kenderaan beroda dua. */
export function rebah(t: number): number {
  if (t <= 0 || t >= JATUH.tamat) return 0;
  const turun = Math.min(1, t / 0.55) ** 2;
  const naik = antara(t, JATUH.baring, JATUH.tamat - 0.1);
  return turun * (1 - naik * naik * (3 - 2 * naik));
}
