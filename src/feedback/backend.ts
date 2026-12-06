/**
 * Pelan 040 — stor maklum balas.
 *
 * Mengikuti corak src/save/backend.ts: satu sambungan IndexedDB dikongsi,
 * setiap tulisan dalam transaksinya sendiri. Stor "feedback" berasingan daripada
 * "saves" supaya simpanan pemain tidak pernah tersentuh.
 */
import { FEEDBACK_STORE, openDB } from "@/lib/idb";
import type { FeedbackEntry } from "./types";

export interface FeedbackBackend {
  write(entry: FeedbackEntry): Promise<void>;
  readAll(): Promise<FeedbackEntry[]>;
  clear(): Promise<void>;
}

let connection: IDBDatabase | undefined;
let opening: Promise<IDBDatabase> | undefined;

function withDatabase<T>(run: (db: IDBDatabase) => Promise<T>): Promise<T> {
  if (connection) return run(connection);

  opening ??= openDB().catch((error) => {
    opening = undefined;
    throw error;
  });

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
        const tx = db.transaction(FEEDBACK_STORE, "readwrite");
        tx.oncomplete = () => resolve();
        tx.onabort = () => reject(tx.error ?? new Error("Transaksi maklum balas dibatalkan"));
        apply(tx.objectStore(FEEDBACK_STORE));
        tx.commit?.();
      }),
  );
}

const idbFeedbackBackend: FeedbackBackend = {
  write(entry) {
    return mutate((store) => store.put(entry));
  },

  readAll() {
    return withDatabase(
      (db) =>
        new Promise((resolve, reject) => {
          const tx = db.transaction(FEEDBACK_STORE, "readonly");
          const request = tx.objectStore(FEEDBACK_STORE).getAll();
          request.onsuccess = () => resolve((request.result as FeedbackEntry[]) ?? []);
          request.onerror = () => reject(request.error);
        }),
    );
  },

  clear() {
    return mutate((store) => store.clear());
  },
};

export const feedbackBackend: FeedbackBackend = idbFeedbackBackend;
