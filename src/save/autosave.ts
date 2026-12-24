import type { SaveBackend } from "@/save/backend";
import { loadSaved, saveNow } from "@/save/save-game";
import { TAB_LAIN, ambilSimpanan, diambilTabLain } from "@/save/tab";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import type { DeliverySession } from "@/types/delivery";

/**
 * Mula autosave di titik selamat.
 * Pulangkan fungsi untuk menghentikannya (dipanggil semasa unmount).
 */
export function startAutosave(backend: SaveBackend): () => void {
  let pending = false;
  // Dihentikan: `saveBeforeLeaving` tidak lagi menulis (dipasang semasa unmount).
  let stopped = false;

  // Tab lain bermain selepas keadaan ini dimuat: sambung daripada simpanan terkini.
  // Permainan yang baru dicipta belum mempunyai `jamAkhir` dan memang menggantikan simpanan itu.
  if (diambilTabLain() && useGameStateStore.getState().jamAkhir !== null) {
    // Bacaan yang gagal tidak mengambil alih: keadaan lama tab ini tidak boleh menindih simpanan itu.
    void loadSaved(backend).then((hasil) => {
      if (hasil.ok) ambilSimpanan();
    });
  } else ambilSimpanan();

  const unsub = useDeliveryStore.subscribe((state, prev) => {
    // Jika sudah ada simpanan yang menunggu, skip perubahan lain
    // (ini elakkan gelung kerana saveNow memanggil notify yang mengubah stor)
    if (pending) return;

    // Tukar fasa kepada "delivering" atau "complete"
    if (
      prev.session.phase !== state.session.phase &&
      (state.session.phase === "delivering" || state.session.phase === "complete")
    ) {
      pending = true;
      void saveNow(backend, Date.now(), true);
      pending = false;
      return;
    }

    // Simpan kemajuan misi bersama penanda parsel, sebelum serahan selesai.
    if (
      state.session.handover?.codCollected &&
      !prev.session.handover?.codCollected &&
      state.session.cargo !== prev.session.cargo
    ) {
      pending = true;
      void saveNow(backend, Date.now(), true);
      pending = false;
      return;
    }

    // Bandarkan senarai id:status untuk parsel berstatus delivered/failed/returned
    const toIdStatus = (session: Pick<DeliverySession, "cargo">): string => {
      return session.cargo
        .filter((p) => p.status === "delivered" || p.status === "failed" || p.status === "returned")
        .map((p) => `${p.id}:${p.status}`)
        .join(",");
    };

    const prevKeys = toIdStatus(prev.session);
    const nextKeys = toIdStatus(state.session);

    if (prevKeys !== nextKeys && nextKeys.length > 0) {
      pending = true;
      void saveNow(backend, Date.now(), true);
      pending = false;
    }
  });

  // Tulisan semasa meninggalkan halaman (pagehide / visibilitychange). Dipisahkan
  // daripada autosave titik selamat supaya laluan ujian boleh mematikan yang satu
  // sahaja: `pauseAutosave` di bawah memadam tulisan ini tetapi membiarkan
  // autosave titik selamat terus menulis, jadi simpanan pertama masih berlaku.
  const saveBeforeLeaving = () => {
    if (stopped || leaveWritesPaused) return;
    void saveNow(backend, Date.now(), true);
  };
  const unsubVehicle = useGameStateStore.subscribe((state, prev) => {
    if (state.vehicleSaveRevision !== prev.vehicleSaveRevision) saveBeforeLeaving();
  });
  const saveWhenHidden = () => {
    if (document.visibilityState === "hidden") saveBeforeLeaving();
    else if (diambilTabLain()) useDeliveryStore.getState().notify(TAB_LAIN, Date.now());
  };
  document.addEventListener("visibilitychange", saveWhenHidden);
  window.addEventListener("pagehide", saveBeforeLeaving);
  activeStops.push(stop);

  return stop;

  function stop() {
    stopped = true;
    const index = activeStops.indexOf(stop);
    if (index >= 0) activeStops.splice(index, 1);
    unsub();
    unsubVehicle();
    document.removeEventListener("visibilitychange", saveWhenHidden);
    window.removeEventListener("pagehide", saveBeforeLeaving);
  }
}

/**
 * Autosave yang sedang hidup, didaftarkan oleh `startAutosave`.
 * Dipakai oleh laluan ujian (Pelan 041 G7b) yang menyunting IndexedDB secara
 * langsung: tanpa ini, `pagehide` semasa `page.reload()` menulis semula simpanan
 * dalam memori dan suntingan ujian Tertimpa.
 */
const activeStops: (() => void)[] = [];

/**
 * Tulisan "semasa meninggalkan halaman" dimatikan globally. Autosave titik selamat
 * (pertukaran fasa, status parsel, `vehicleSaveRevision`) tidak terjejas.
 */
let leaveWritesPaused = false;

/**
 * Matikan tulisan autosave semasa meninggalkan halaman; pulangkan bilangan autosave
 * yang dipasung. Dipakai oleh laluan ujian (Pelan 041 G7b) sebelum `page.reload()`:
 * tanpa ini, `pagehide` menulis semula simpanan dalam memori dan suntingan ujian
 * Tertimpa. Autosave titik selamat kekal hidup supaya simpanan pertama masih ditulis.
 */
export function pauseAutosave(): number {
  leaveWritesPaused = true;
  return activeStops.length;
}

/** Batalkan `pauseAutosave`; tulisan semasa meninggalkan halaman menulis semula. */
export function resumeAutosave(): void {
  leaveWritesPaused = false;
}
