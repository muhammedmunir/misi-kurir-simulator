import { ISYARAT, ISYARAT_SELA_MS, parseClientMessage } from "@/online/protocol";
import { RoomCore } from "@/online/room-core";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { teksIsyarat, terimaIsyarat, useIsyarat } from "./isyarat";

beforeEach(() => {
  vi.useFakeTimers();
  useIsyarat.setState({ senarai: [] });
});
afterEach(() => vi.useRealTimers());

it("pelayan hanya menerima nombor isyarat yang wujud", () => {
  const baca = (k: unknown) => parseClientMessage(JSON.stringify({ t: "isyarat", k, teks: "apa sahaja" }));
  expect(baca(0)).toEqual({ t: "isyarat", k: 0 });
  for (const k of [-1, ISYARAT.length, 1.5, "0", null]) expect(baca(k)).toBeNull();
});

it("isyarat sampai kepada semua pemain lain, dan yang terlalu kerap diabaikan", () => {
  const bilik = new RoomCore("ABCDEF", 0);
  for (const n of [1, 2, 3])
    bilik.hello(
      `s${n}`,
      {
        t: "hello",
        v: 1,
        playerId: `00000000-0000-4000-8000-00000000000${n}`,
        secret: "1".repeat(32),
        name: `Ali${n}`,
      },
      `h${n}`,
      0,
    );
  const id = "00000000-0000-4000-8000-000000000001";
  expect(bilik.isyarat("s1", 1, 100)).toEqual([{ to: ["s2", "s3"], msg: { t: "isyarat", id, k: 1 } }]);
  expect(bilik.isyarat("s1", 2, 100 + ISYARAT_SELA_MS - 1)).toEqual([]);
  expect(bilik.isyarat("s2", 2, 200)).toHaveLength(1);
  expect(bilik.isyarat("s1", 2, 100 + ISYARAT_SELA_MS)).toHaveLength(1);
  expect(bilik.isyarat("tiada", 2, 9_999)).toEqual([]);
});

it("satu baris bagi setiap pemain, dan hilang selepas beberapa saat", () => {
  terimaIsyarat("a", 0);
  terimaIsyarat("b", 1);
  terimaIsyarat("a", 4);
  terimaIsyarat("c", 99);
  expect(useIsyarat.getState().senarai.map((i) => [i.id, i.k])).toEqual([
    ["b", 1],
    ["a", 4],
  ]);
  expect(teksIsyarat("a")).toBe("Hati-hati");
  vi.advanceTimersByTime(5_000);
  expect(teksIsyarat("a")).toBeUndefined();
});
