import { HUD } from "@/components/HUD";
import { isPallet } from "@/delivery/pallet";
import { createSession } from "@/lib/delivery-system";
import { useOnlineWorld } from "@/lib/online-world";
import { useTamat } from "@/malam/tamat";
import { type SaveBackend, saveBackends } from "@/save/backend";
import { useDeliveryStore } from "@/store/delivery";
import { useSceneStore } from "@/store/game";
import { useGameStateStore } from "@/store/gamestate";
import { CAFE, SHOP, deliveringTo } from "@/test/delivery-fixtures";
import type { DeliverySession } from "@/types/delivery";
import { Scene } from "@/types/scene";
import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

let root: Root;
let container: HTMLDivElement;
const asal = saveBackends.current;
const senyap: SaveBackend = { read: async () => null, write: async () => {}, clear: async () => {} };
const butang = (teks: string) => [...container.querySelectorAll("button")].find((b) => b.textContent === teks);
const kadProfil = () => container.querySelector<HTMLButtonElement>('button[aria-label="Profil kurier"]');
const tugasan = () => container.querySelector(".hud-bottom__kira")?.textContent;
const sesi = (session: DeliverySession) => act(() => useDeliveryStore.setState({ session }));

/** Muatan lori: `palet` yang pertama ialah palet, selebihnya parsel biasa. */
function muatan(jumlah: number, palet: number): DeliverySession {
  const s = deliveringTo(Array.from({ length: jumlah }, (_, i) => (i % 2 ? CAFE : SHOP)));
  const cargo = s.cargo.map((p, i) => (i < palet ? { ...p, pallet: true as const } : p));
  expect(cargo.filter(isPallet)).toHaveLength(palet);
  return { ...s, cargo, carry: [] };
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  saveBackends.current = senyap;
  useGameStateStore.getState().createNewGame("Kurier Ujian");
  useSceneStore.setState({ currentScene: Scene.GAME, nextScene: null, isTransitioning: false });
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root.render(<HUD />));
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  saveBackends.current = asal;
  useOnlineWorld.setState({ active: false });
  useTamat.setState({ ringkasan: null });
  useDeliveryStore.getState().reset();
  useGameStateStore.getState().resetGame();
  vi.unstubAllGlobals();
});

it("lori: hanya palet sebenar disebut palet, dan parsel biasa turut dikira", () => {
  act(() => useGameStateStore.setState({ activeVehicleId: "lori-kargo" }));
  const memuat = (s: DeliverySession): DeliverySession => ({
    ...s,
    phase: "loading",
    cargo: s.cargo.map((p) => ({ ...p, status: "loaded" })),
  });
  sesi(memuat(muatan(3, 0)));
  expect(tugasan()).toBe("Memuat: 3 parsel");
  sesi(memuat(muatan(3, 3)));
  expect(tugasan()).toBe("Memuat: 3 palet");
  sesi(memuat(muatan(5, 2)));
  expect(tugasan()).toBe("Memuat: 5 muatan (2 palet)");
  sesi(muatan(5, 2));
  expect(tugasan()).toBe("5 muatan untuk dihantar (2 palet)");
  sesi(muatan(2, 2));
  expect(tugasan()).toBe("2 palet untuk dihantar");
});

it("butang Profil dimatikan semasa ringkasan 9 malam menunggu atau terbuka", () => {
  expect(kadProfil()?.disabled).toBe(false);
  act(() => useTamat.setState({ ringkasan: { disimpan: 0, hilang: 0, denda: 0, amaran: false } }));
  expect(kadProfil()?.disabled).toBe(true);
});

it("Profil yang terbuka ditutup apabila keluar ke Menu", async () => {
  const profil = () => container.querySelector("section.career");
  act(() => kadProfil()?.click());
  expect(profil()).not.toBeNull();
  await act(async () => butang("Menu")?.click());
  act(() => useSceneStore.setState({ currentScene: Scene.MENU, nextScene: null, isTransitioning: false }));
  act(() => useSceneStore.setState({ currentScene: Scene.GAME }));
  expect(container.querySelector(".hud")).not.toBeNull();
  expect(profil()).toBeNull();
});

it("main bersama: notis menyebut kenderaan yang dipandu", () => {
  act(() => {
    useGameStateStore.setState({ activeVehicleId: "van-kargo" });
    useOnlineWorld.setState({ active: true });
  });
  sesi({ ...createSession(), interactionMessage: "Motor diparkir dalam kotak" });
  expect(container.textContent).toContain("Van diparkir dalam kotak");
});

it("notis misi menunggu notis naik level hilang sebelum masanya bermula", () => {
  vi.useFakeTimers();
  try {
    act(() => root.render(<HUD />));
    const player = useGameStateStore.getState().player as NonNullable<
      ReturnType<typeof useGameStateStore.getState>["player"]
    >;
    // Kemas kini pertama menjadi asas; naik level dikira daripadanya.
    act(() => useGameStateStore.setState({ player: { ...player } }));
    act(() =>
      useGameStateStore.setState({
        player: { ...player, level: player.level + 1 },
        missionNotice: { text: "Misi selesai: ujian" } as never,
      }),
    );
    expect(container.querySelector(".notis[data-jenis=naik]")?.textContent).toBe(
      "Naik ke Lv.2+RM40.00 · Dibuka: Naik taraf kenderaan di bengkel",
    );
    act(() => vi.advanceTimersByTime(6_600));
    expect(container.querySelector(".notis[data-jenis=naik]")).toBeNull();
    act(() => vi.advanceTimersByTime(5_000));
    expect(container.textContent).toContain("Misi selesai: ujian");
    act(() => vi.advanceTimersByTime(600));
    expect(useGameStateStore.getState().missionNotice).toBeNull();
  } finally {
    vi.useRealTimers();
  }
});

it("notis misi menunggu panel serah terima ditutup sebelum masanya bermula", () => {
  vi.useFakeTimers();
  try {
    const s = deliveringTo([SHOP]);
    act(() => root.render(<HUD />));
    sesi({ ...s, handover: { parcelId: s.cargo[0].id } as unknown as DeliverySession["handover"] });
    act(() => useGameStateStore.setState({ missionNotice: { text: "Misi selesai: ujian" } as never }));
    act(() => vi.advanceTimersByTime(20_000));
    expect(useGameStateStore.getState().missionNotice).not.toBeNull();
    sesi(s);
    act(() => vi.advanceTimersByTime(5_000));
    expect(container.textContent).toContain("Misi selesai: ujian");
    act(() => vi.advanceTimersByTime(600));
    expect(useGameStateStore.getState().missionNotice).toBeNull();
  } finally {
    vi.useRealTimers();
  }
});
