// @vitest-environment jsdom
import { hashSecret } from "@/online/protocol";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { lukisButangGoogle, masukGoogle } from "./akaun-google";
import { adaIdentiti, onlineIdentity, terpautGoogle } from "./online-identity";

const initialize = vi.fn();
beforeEach(() => {
  vi.stubEnv("VITE_ONLINE_URL", "https://contoh.test");
  vi.stubEnv("VITE_GOOGLE_CLIENT_ID", "klien");
  vi.stubGlobal("google", { accounts: { id: { initialize, renderButton: vi.fn() } } });
  vi.spyOn(document.head, "append").mockImplementation((skrip) => {
    (skrip as HTMLScriptElement).onload?.(new Event("load"));
  });
});
afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("identiti hanya disimpan selepas log masuk Google diterima, dengan kunci yang sama seperti nonce", async () => {
  await lukisButangGoogle(document.createElement("div"), () => {});
  expect(adaIdentiti(), "butang dibuka lalu dibatalkan").toBe(false);

  const badan: { playerId: string; secret: string }[] = [];
  const fetch = vi.fn(async (_url: string, init: RequestInit) => {
    badan.push(JSON.parse(init.body as string));
    return Response.json({ code: "token" }, { status: 401 });
  });
  vi.stubGlobal("fetch", fetch);
  expect((await masukGoogle("t")).jenis).toBe("ralat");
  expect(adaIdentiti()).toBe(false);

  fetch.mockImplementationOnce(async (_url, init) => {
    badan.push(JSON.parse(init.body as string));
    return Response.json({ hasil: "dipaut" });
  });
  expect(await masukGoogle("t")).toEqual({ jenis: "dipaut" });
  expect(badan[1]).toMatchObject({ playerId: badan[0].playerId, secret: badan[0].secret });
  expect(onlineIdentity()).toEqual({ playerId: badan[1].playerId, secret: badan[1].secret });
  expect(initialize.mock.calls[0][0].nonce).toBe(await hashSecret(badan[1].secret));
  expect(terpautGoogle()).toBe(true);
});

it("ralat akaun yang dipindahkan menyebut nama butang sebenar", async () => {
  vi.stubGlobal("fetch", async () => Response.json({ code: "kunci-salah" }, { status: 403 }));
  expect(await masukGoogle("t")).toMatchObject({ teks: expect.stringContaining("Padam kemajuan online di Tetapan") });
});

it("akaun Google lain ditolak dengan sebab yang jelas", async () => {
  vi.stubGlobal("fetch", async () => Response.json({ code: "akaun-lain" }, { status: 422 }));
  expect(await masukGoogle("t")).toMatchObject({ jenis: "ralat", teks: expect.stringContaining("akaun Google lain") });
});
