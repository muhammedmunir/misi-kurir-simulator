import { parseClientMessage } from "@/online/protocol";
import { RoomCore } from "@/online/room-core";
import { expect, it } from "vitest";

const hello = (n: number, lain: object = {}) =>
  parseClientMessage(
    JSON.stringify({
      t: "hello",
      v: 1,
      playerId: `00000000-0000-4000-8000-00000000000${n}`,
      secret: String(n).repeat(32),
      name: "Ali",
      ...lain,
    }),
  ) as never;

it("gaya topi yang tidak dikenali dibuang tanpa menolak pemain", () => {
  expect(hello(1, { topi: "merah-jalur-emas" })).toMatchObject({ topi: "merah-jalur-emas" });
  for (const topi of ["ungu-polos-asal", 7, null, "<b>"]) {
    const m = hello(1, { topi });
    expect(m).toMatchObject({ t: "hello" });
    expect(m).not.toHaveProperty("topi");
  }
});

it("pemain lain nampak topi, dan topi baharu selepas sambungan semula dihantar kepada mereka", () => {
  const r = new RoomCore("ABCDEF", 0);
  r.hello("a", hello(1), "h1", 0);
  const masuk = r.hello("b", hello(2, { topi: "hitam-songket-emas" }), "h2", 0);
  expect(masuk.out).toContainEqual({
    to: ["a"],
    msg: { t: "join", player: expect.objectContaining({ topi: "hitam-songket-emas" }) },
  });
  const tukar = r.hello("b2", hello(2, { topi: "putih-polos-asal" }), "h2", 1);
  expect(tukar.out).toContainEqual({
    to: ["a"],
    msg: { t: "join", player: expect.objectContaining({ topi: "putih-polos-asal" }) },
  });
  const sama = r.hello("b3", hello(2, { topi: "putih-polos-asal" }), "h2", 2);
  expect(sama.out.some((o) => o.msg.t === "join")).toBe(false);
});
