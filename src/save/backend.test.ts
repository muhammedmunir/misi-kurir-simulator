import { openDB } from "@/lib/idb";
import { beforeEach, expect, it, vi } from "vitest";

vi.mock("@/lib/idb", () => ({ openDB: vi.fn() }));

beforeEach(() => {
  vi.resetModules();
  vi.mocked(openDB).mockReset();
});

function fakeDatabase() {
  let record: { id: string; data: unknown } | undefined;
  const transaction = vi.fn(() => {
    const tx = {
      oncomplete: () => {},
      objectStore: () => ({
        put(next: NonNullable<typeof record>) {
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
