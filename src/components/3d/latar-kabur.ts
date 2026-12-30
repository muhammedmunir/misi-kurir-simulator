/** Permintaan latar kabur daripada kamera; hanya rupa realistik melukisnya. Lihat `realistik/kabur.ts`. */
export const kaburLatar = {
  mahu: false,
  /** Jarak fokus dari kamera (m). */
  fokus: 6,
  /** Jalur yang kekal tajam di hadapan dan belakang fokus, sebagai nisbah jaraknya. */
  jalur: 0.16,
};

export function fokusPada(jarak: number, jalur: number): void {
  kaburLatar.mahu = true;
  kaburLatar.fokus = Math.max(0.5, jarak);
  kaburLatar.jalur = jalur;
}
