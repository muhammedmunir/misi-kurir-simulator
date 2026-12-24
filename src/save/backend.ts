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
          request.onsuccess = () => resolve(request.result?.data ?? null);
          request.onerror = () => reject(request.error);
        }),
    );
  },

  write(data) {
    return mutate((store) => store.put({ id: KEY, data }));
  },

  clear() {
    // Tab lain yang masih terbuka tidak boleh menulis semula permainan yang dipadam.
    ambilSimpanan();
    return mutate((store) => store.delete(KEY));
  },
};

export const saveBackends: { current: SaveBackend } = { current: idbBackend };
