/** Kemajuan memuat dunia, dibaca oleh menu dan skrin muat. */
import { create } from "zustand";

export const useMuat = create<{
  siap: boolean;
  /** Simpanan sudah dibaca, jadi menu boleh dipakai walaupun bandar belum siap. */
  menu: boolean;
  bahagian: number;
  langkah: string;
}>(() => ({
  siap: false,
  menu: false,
  bahagian: 0,
  langkah: "Memuat bandar",
}));

/** Semua fail sudah tiba; peranti menyediakan grafik. Sambungan internet bukan lagi punca kelewatan. */
export const LANGKAH_CAHAYA = "Menyusun cahaya";

/** Jumlah fail bertambah sementara dimuat; bar tidak pernah berundur. */
export function maju(bahagian: number, langkah?: string): void {
  useMuat.setState((s) => ({ bahagian: Math.max(s.bahagian, Math.min(1, bahagian)), langkah: langkah ?? s.langkah }));
}

/** Kemajuan yang dikumpul di belakang menu dikekalkan; hanya dunia yang sudah siap bermula semula daripada kosong. */
export function mulaMuat(): void {
  useMuat.setState((s) => ({ siap: false, bahagian: s.siap ? 0 : s.bahagian, langkah: "Memuat bandar" }));
}

export function siapMuat(): void {
  useMuat.setState({ siap: true, bahagian: 1 });
}
