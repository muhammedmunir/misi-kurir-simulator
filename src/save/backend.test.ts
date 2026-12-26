import { openDB } from "@/lib/idb";
import { beforeEach, expect, it, vi } from "vitest";

vi.mock("@/lib/idb", () => ({ openDB: vi.fn() }));

beforeEach(() => {
  vi.resetModules();
  vi.mocked(openDB).mockReset();
  localStorage.clear();
});

/** `putus` benar: transaksi tulisan tidak pernah siap, seperti halaman yang ditutup semasa ia berjalan. */
function fakeDatabase(putus = { kini: false }) {
  let record: { id: string; data: unknown } | undefined;
  const transaction = vi.fn(() => {
    const tx = {
      oncomplete: () => {},
      objectStore: () => ({
        put(next: NonNullable<typeof record>) {
          if (putus.kini) return;
          const snapshot = structuredClone(next);
          queueMicrotask(() => {
            record = snapshot;
            tx.oncomplete();
          });
        },
        delete() {
          queueMicrotask(() => {
            record = undefined;
            tx.oncomplete();
          });
        },
        get() {
          const request = { result: record, onsuccess: () => {} };
          queueMicrotask(() => request.onsuccess());
          return request;
        },
      }),
    };
    return tx;
  });
  return { transaction, close: vi.fn(), addEventListener: vi.fn() };
}

it("mengekalkan tulisan kedua walaupun pembukaan pertama IndexedDB dilambatkan", async () => {
  const { saveBackends } = await import("./backend");
  const db = fakeDatabase() as unknown as IDBDatabase;
  let finishOpening!: (db: IDBDatabase) => void;
  vi.mocked(openDB)
    .mockReturnValueOnce(
      new Promise((resolve) => {
        finishOpening = resolve;
      }),
    )
    .mockResolvedValue(db);

  const first = saveBackends.current.write({ money: 500 });
  const second = saveBackends.current.write({ money: 512 });
  // Beri peluang kepada pembukaan kedua (jika ada) mendahului pembukaan pertama.
  await Promise.resolve();
  await Promise.resolve();
  finishOpening(db);
  await Promise.all([first, second]);

  expect(await saveBackends.current.read()).toEqual({ money: 512 });
  expect(openDB).toHaveBeenCalledTimes(1);
});

it("tulisan yang terputus semasa halaman ditutup dipulihkan daripada salinan", async () => {
  const putus = { kini: false };
  vi.mocked(openDB).mockResolvedValue(fakeDatabase(putus) as unknown as IDBDatabase);
  const { saveBackends } = await import("./backend");
  await saveBackends.current.write({ savedAt: 1, wang: 500 });
  expect(localStorage.length, "salinan dibuang selepas transaksi siap").toBe(0);

  putus.kini = true;
  void saveBackends.current.write({ savedAt: 2, wang: 512 });
  await Promise.resolve();
  expect(await saveBackends.current.read()).toEqual({ savedAt: 2, wang: 512 });

  // Simpanan yang lebih baharu dalam IndexedDB tidak ditindih oleh salinan lama.
  const lama = Object.entries(localStorage)[0] as [string, string];
  putus.kini = false;
  await saveBackends.current.write({ savedAt: 3, wang: 530 });
  localStorage.setItem(...lama);
  expect(await saveBackends.current.read()).toEqual({ savedAt: 3, wang: 530 });
});

it("memadam simpanan turut membuang salinan yang belum siap", async () => {
  const putus = { kini: true };
  vi.mocked(openDB).mockResolvedValue(fakeDatabase(putus) as unknown as IDBDatabase);
  const { saveBackends } = await import("./backend");
  void saveBackends.current.write({ savedAt: 2, wang: 512 });
  await saveBackends.current.clear();
  expect(await saveBackends.current.read()).toBeNull();
});
