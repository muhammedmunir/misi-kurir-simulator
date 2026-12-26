// @vitest-environment jsdom
import { gayaTopiDari } from "@/online/gaya-topi";
import { useGameStateStore } from "@/store/gamestate";
import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PanelSokong } from "./PanelSokong";
import { CORAK_PENYOKONG, beriCorakPenyokong, semakKod, usePenyokong } from "./penyokong";

vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
let akar: Root;
let bekas: HTMLElement;
const jawab = (isi: unknown, status = 200) =>
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify(isi), { status })),
  );
const butang = (nama: string) => [...bekas.querySelectorAll("button")].find((b) => b.textContent === nama);
const hati = { ...gayaTopiDari(undefined), corak: "hati" as const };

beforeEach(() => {
  localStorage.clear();
  vi.stubEnv("VITE_SOKONGAN_URL", "https://contoh.test/sokong");
  vi.stubEnv("VITE_ONLINE_URL", "https://pelayan.test");
  usePenyokong.setState({ kod: "SK-7F3K-2Q9M", sah: false, disalin: false });
  useGameStateStore.getState().createNewGame("Ujian");
  bekas = document.body.appendChild(document.createElement("div"));
  akar = createRoot(bekas);
});
afterEach(() => {
  act(() => akar.unmount());
  bekas.remove();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
});

it("corak Hati terkunci sehingga kod disahkan, kemudian kekal dalam simpanan tanpa bayaran", async () => {
  const game = useGameStateStore.getState;
  const wang = game().player?.money;
  beriCorakPenyokong();
  expect(game().pakaiTopi(hati)).toBe(false);
  jawab({ penyokong: true });
  expect(await semakKod()).toBe("sah");
  beriCorakPenyokong();
  beriCorakPenyokong();
  expect(game().player?.topi?.milik.filter((m) => m === CORAK_PENYOKONG)).toHaveLength(1);
  expect(game().pakaiTopi(hati)).toBe(true);
  expect(game().player?.money).toBe(wang);
});

it("kod peranti lain hanya menggantikan kod semasa selepas disahkan", async () => {
  jawab({ penyokong: false });
  expect(await semakKod("SK-AAAA-BBBB")).toBe("belum");
  expect(await semakKod("bukan kod")).toBe("format");
  jawab({}, 429);
  expect(await semakKod("SK-AAAA-BBBB")).toBe("gagal");
  expect(usePenyokong.getState()).toMatchObject({ kod: "SK-7F3K-2Q9M", sah: false });
  jawab({ penyokong: true });
  expect(await semakKod("sk aaaa bbbb")).toBe("sah");
  expect(JSON.parse(localStorage.getItem("mks-penyokong") ?? "")).toMatchObject({ kod: "SK-AAAA-BBBB", sah: true });
});

it("skrin Sokong memaparkan kod, menyemak semula apabila pemain kembali, dan berterima kasih", async () => {
  jawab({ penyokong: false });
  await act(async () => akar.render(<PanelSokong />));
  expect(bekas.textContent).toContain("SK-7F3K-2Q9M");
  await act(async () => butang("Salin kod")?.click());
  await act(async () => butang("Semak kod")?.click());
  expect(bekas.querySelector("output")?.textContent).toContain("belum diterima");
  jawab({ penyokong: true });
  await act(async () => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
  expect(bekas.querySelector("output")?.textContent).toContain("Terima kasih");
  expect(bekas.textContent).toContain("Anda penyokong Misi Kurir");
  expect(butang("Semak kod")).toBeUndefined();
});

it("tanpa pelayan online, skrin hanya memberi pautan sumbangan", async () => {
  vi.stubEnv("VITE_ONLINE_URL", "");
  await act(async () => akar.render(<PanelSokong />));
  expect(bekas.textContent).not.toContain("SK-7F3K-2Q9M");
  expect(bekas.querySelector("a")?.getAttribute("href")).toBe("https://contoh.test/sokong");
});
