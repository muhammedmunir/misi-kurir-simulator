const DB_NAME = "misikurir-db";
// v2 (Pelan 040): stor "feedback" ditambah. Stor "saves" TIDAK berubah, jadi
// simpanan pemain v1 terus dibaca tanpa migrasi dan SAVE_VERSION kekal 1.
export const DB_VERSION = 2;
export const STORE_NAME = "saves";
export const FEEDBACK_STORE = "feedback";

export async function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
        store.createIndex("timestamp", "timestamp", { unique: false });
      }
      if (!db.objectStoreNames.contains(FEEDBACK_STORE)) {
        const feedback = db.createObjectStore(FEEDBACK_STORE, { keyPath: "id" });
        feedback.createIndex("createdAt", "createdAt", { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
