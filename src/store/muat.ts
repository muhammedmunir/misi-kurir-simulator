/** Kemajuan memuat dunia, dibaca oleh menu dan skrin muat. */
import { create } from "zustand";

export const useMuat = create<{ siap: boolean; bahagian: number; langkah: string }>(() => ({
  siap: false,
  bahagian: 0,
  langkah: "Memuat bandar",
}));

/** Jumlah fail bertambah sementara dimuat; bar tidak pernah berundur. */
export function maju(bahagian: number, langkah?: string): void {
  useMuat.setState((s) => ({ bahagian: Math.max(s.bahagian, Math.min(1, bahagian)), langkah: langkah ?? s.langkah }));
}

export function mulaMuat(): void {
  useMuat.setState({ siap: false, bahagian: 0, langkah: "Memuat bandar" });
  delete document.documentElement.dataset.dunia;
}

export function siapMuat(): void {
  useMuat.setState({ siap: true, bahagian: 1 });
  document.documentElement.dataset.dunia = "siap";
}
