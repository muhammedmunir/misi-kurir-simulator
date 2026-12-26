import { fullMode } from "@/dev/full-mode";
import { openDB } from "@/lib/idb";
import { ambilSimpanan } from "@/save/tab";

export interface SaveBackend {
  read(): Promise<unknown>;
  write(data: unknown): Promise<void>;
  clear(): Promise<void>;
}

const STORE_NAME = "saves";

const KEY = fullMode ? "ujian-penuh" : "current";

/**
 * Salinan tulisan yang belum disahkan oleh IndexedDB. Pelayar boleh membuang transaksi yang bermula semasa halaman
 * ditutup, manakala localStorage ditulis serta-merta. Salinan dibuang sebaik transaksinya siap.
 */
const SALINAN = `mks-simpanan-${KEY}`;

function salin(data: unknown): string | null {
  try {
    const teks = JSON.stringify(data);
    localStorage.setItem(SALINAN, teks);
    return teks;
  } catch {
    return null;
  }
}

/** Tanpa `teks`, salinan dibuang walaupun milik tab lain. */
function buangSalinan(teks?: string): void {
  try {
    if (teks === undefined || localStorage.getItem(SALINAN) === teks) localStorage.removeItem(SALINAN);
  } catch {}
}

function bacaSalinan(): unknown {
  try {
    return JSON.parse(localStorage.getItem(SALINAN) ?? "null");
  } catch {
    return null;
  }
}

const masaSimpan = (data: unknown) => Number((data as { savedAt?: unknown } | null)?.savedAt ?? 0) || 0;

/** Salinan hanya menang apabila ia lebih baharu: tulisan selepasnya mungkin sudah siap. */
const terbaharu = (data: unknown) => {
  const salinan = bacaSalinan();
  return masaSimpan(salinan) > masaSimpan(data) ? salinan : data;
};

let connection: IDBDatabase | undefined;
let opening: Promise<IDBDatabase> | undefined;

function withDatabase<T>(run: (db: IDBDatabase) => Promise<T>): Promise<T> {
  // Ketika halaman akan ditutup, mulakan transaksi tanpa menunggu giliran mikro.
  if (connection) return run(connection);

  opening ??= openDB().catch((error) => {
    opening = undefined;
    throw error;
  });

  // Panggilan ketika pembukaan DB menunggu pada Promise yang sama, mengikut turutan.
  return opening.then((db) => {
    if (!connection) {
      const forget = () => {
        if (connection === db) connection = undefined;
      };
      db.addEventListener("close", forget);
      db.addEventListener("versionchange", () => {
        forget();
        db.close();
      });
      connection = db;
      opening = undefined;
    }
    return run(db);
  });
}

function mutate(apply: (store: IDBObjectStore) => void): Promise<void> {
  return withDatabase(
    (db) =>
      new Promise((resolve, reject) => {
        // Semua perubahan menggunakan stor yang sama. IndexedDB menjalankannya
        // mengikut turutan transaksi dicipta, termasuk ketika tulisan masih aktif.
        const tx = db.transaction(STORE_NAME, "readwrite");
        tx.oncomplete = () => resolve();
        tx.onabort = () => reject(tx.error ?? new Error("Transaksi simpanan dibatalkan"));
        apply(tx.objectStore(STORE_NAME));
        // Minta commit sekarang, tanpa menunggu satu lagi giliran acara halaman.
        tx.commit?.();
      }),
  );
}

const idbBackend: SaveBackend = {
  read() {
    return withDatabase(
      (db) =>
        new Promise((resolve, reject) => {
          const tx = db.transaction(STORE_NAME, "readonly");
          const request = tx.objectStore(STORE_NAME).get(KEY);
          request.onsuccess = () => resolve(terbaharu(request.result?.data ?? null));
          request.onerror = () => reject(request.error);
        }),
    );
  },

  async write(data) {
    const teks = salin(data);
    await mutate((store) => store.put({ id: KEY, data }));
    if (teks !== null) buangSalinan(teks);
  },

  clear() {
    // Tab lain yang masih terbuka tidak boleh menulis semula permainan yang dipadam.
    ambilSimpanan();
    buangSalinan();
    return mutate((store) => store.delete(KEY));
  },
};

export const saveBackends: { current: SaveBackend } = { current: idbBackend };
