import { nomborHujungMinggu } from "@/bersama/hujung-minggu";
import { useGameStateStore } from "@/store/gamestate";
import { useTutorial } from "@/tutorial/simpanan";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { mulaMinggu } from "./giliran";
import { selaraskanGotong, useGotong } from "./gotong-klien";

const stor = () => useGameStateStore.getState();
const kini = nomborHujungMinggu(Date.now());
const KOD = "11111111-1111-4111-8111-111111111111";
const jawab = (status: number, isi: object) =>
  vi.fn(async (_url: string, _isi: RequestInit) => Response.json(isi, { status }));
const badan = (f: ReturnType<typeof jawab>, i = 0) => JSON.parse(String(f.mock.calls[i][1].body));

beforeEach(() => {
  vi.stubEnv("VITE_ONLINE_URL", "https://pelayan.test");
  stor().createNewGame("Ujian");
  useTutorial.setState({ mula: false, selesai: true });
  useGotong.setState({ keadaan: "belum", minggu: 0, jumlah: 0, kurier: 0 });
});
afterEach(() => {
  mulaMinggu("", true);
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  stor().resetGame();
});
const simpan = (minggu: number, siap: number) =>
  useGameStateStore.setState((s) => ({
    career: { ...s.career, minggu: { id: `gotong-${minggu}`, siap, dibayar: 0, kod: KOD } },
  }));

it("menghantar jumlah kumulatif sekali, dan mencuba semula selepas gagal", async () => {
  mulaMinggu("?acara=gotong", false);
  simpan(kini, 4);
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("tiada talian")));
  await selaraskanGotong();
  expect(useGotong.getState().keadaan).toBe("luar");
  expect(stor().career.minggu?.dihantar).toBeUndefined();

  const f = jawab(200, { minggu: kini, jumlah: 31, kurier: 2 });
  vi.stubGlobal("fetch", f);
  const wang = stor().player?.money ?? 0;
  await selaraskanGotong();
  expect(badan(f)).toEqual({ minggu: kini, id: KOD, jumlah: 4 });
  expect(useGotong.getState()).toMatchObject({ keadaan: "ada", jumlah: 31, kurier: 2 });
  expect(stor().player?.money).toBe(wang + 25);
  await selaraskanGotong();
  expect(f).toHaveBeenCalledTimes(1);
});

it("menutup minggu lepas sekali sahaja, walaupun kiraannya sudah dibuang", async () => {
  mulaMinggu("?acara=jualan", false);
  simpan(kini - 1, 5);
  const f = jawab(200, { minggu: kini - 1, jumlah: 85, kurier: 9 });
  vi.stubGlobal("fetch", f);
  const wang = stor().player?.money ?? 0;
  await selaraskanGotong();
  await selaraskanGotong();
  expect(f).toHaveBeenCalledTimes(1);
  expect(stor().player?.money).toBe(wang + 50);
  expect(stor().career.minggu?.tutup).toBe(true);

  simpan(kini - 9, 5);
  const lama = jawab(400, { code: "minggu" });
  vi.stubGlobal("fetch", lama);
  await selaraskanGotong();
  await selaraskanGotong();
  expect(lama).toHaveBeenCalledTimes(1);
  expect(stor().player?.money).toBe(wang + 50);
});

it("tidak menghubungi pelayan apabila tiada Gotong-royong", async () => {
  const f = jawab(200, {});
  vi.stubGlobal("fetch", f);
  await selaraskanGotong();
  mulaMinggu("?acara=jualan", false);
  await selaraskanGotong();
  expect(f).not.toHaveBeenCalled();
});
