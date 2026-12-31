import { RoomHost } from "@/bersama/room-host";
import { expect, it } from "vitest";
import { type HelloMessage, ISYARAT_SELA_MS, parseClientMessage } from "./protocol";

const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const hello = (n: number, lain: object = {}): HelloMessage => ({
  t: "hello",
  v: 1,
  playerId: id(n),
  secret: "1".repeat(32),
  name: `Ali${n}`,
  ...lain,
});

function bilik(dibuka: boolean) {
  const r = new RoomHost("ABCDEF", 0);
  r.sembangDibuka = dibuka;
  const aluan = r.hello("s1", hello(1), "h1", 0).out[0].msg;
  r.hello("s2", hello(2), "h2", 0);
  r.hello("s3", hello(3, { hadir: true }), "h3", 0);
  return { r, aluan };
}

it("mesej yang ditapis sampai kepada penghantar dan rakan sebilik", () => {
  const { r, aluan } = bilik(true);
  expect(aluan).toMatchObject({ t: "welcome", sembang: true });
  expect(r.sembang("s1", " jom  babi ", 100)).toEqual([
    { to: ["s1", "s2"], msg: { t: "sembang", id: id(1), s: "jom ***" } },
  ]);
  expect(r.sembang("s1", "lagi", 99 + ISYARAT_SELA_MS)).toEqual([]);
  expect(r.sembang("s2", "ya", 200)).toHaveLength(1);
  expect(r.sembang("s1", "lagi", 100 + ISYARAT_SELA_MS)).toHaveLength(1);
  expect(r.sembang("s1", "   ", 99_999)).toEqual([]);
  expect(r.sembang("s3", "hai", 99_999)).toEqual([]);
  expect(r.sembang("tiada", "hai", 99_999)).toEqual([]);
});

it("bandar awam menolak teks bebas tanpa memutuskan sambungan", () => {
  const { r, aluan } = bilik(false);
  expect(aluan).not.toHaveProperty("sembang");
  expect(r.sembang("s1", "hai", 100)).toEqual([]);
});

it("hanya teks diterima", () => {
  expect(parseClientMessage(JSON.stringify({ t: "sembang", s: "hai", id: id(2) }))).toEqual({ t: "sembang", s: "hai" });
  for (const s of [1, null, ["a"], undefined])
    expect(parseClientMessage(JSON.stringify({ t: "sembang", s }))).toBeNull();
});
