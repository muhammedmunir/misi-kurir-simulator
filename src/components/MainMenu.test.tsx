/**
 * Pelan 052b-D: menu utama memaklumkan kegagalan simpanan semasa keluar dari
 * permainan (toast dalam permainan tidak kelihatan di skrin menu), dan "Teruskan"
 * mengutamakan permainan dalam memori sebelum membaca simpanan di disk.
 */
/// <reference types="vite/client" />
import { MainMenu } from "@/components/MainMenu";
import { type SaveBackend, saveBackends } from "@/save/backend";
import { buildSave } from "@/save/save-schema";
import { useDeliveryStore } from "@/store/delivery";
import { useSceneStore } from "@/store/game";
import { useGameStateStore } from "@/store/gamestate";
import { Scene } from "@/types/scene";
import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

function memory(initial: unknown = null): SaveBackend {
  let stored: string | null = initial === null ? null : JSON.stringify(initial);
  return {
    read: async () => (stored === null ? null : JSON.parse(stored)),
    write: async (data: unknown) => {
      stored = JSON.stringify(data);
    },
    clear: async () => {
      stored = null;
    },
  };
}

const flush = () =>
  act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });

describe("MainMenu — kegagalan simpanan dan Teruskan", () => {
  const original = saveBackends.current;
  let container: HTMLDivElement;
  let root: Root;

  const button = (label: string) =>
    [...container.querySelectorAll("button")].find((b) => b.textContent?.includes(label)) ?? null;

  function freshMenu() {
    useSceneStore.setState({ currentScene: Scene.MENU, nextScene: null, isTransitioning: false });
  }

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    saveBackends.current = original;
    useGameStateStore.setState({ player: null });
    useDeliveryStore.getState().reset();
  });

  it("kegagalan menyimpan semasa Menu → mesej jelas di menu utama", async () => {
    useGameStateStore.getState().createNewGame("Ali");
    useDeliveryStore.getState().notify("Gagal menyimpan", 1);
    saveBackends.current = memory();
    freshMenu();
    act(() => root.render(<MainMenu />));
    await flush();

    const alert = container.querySelector('[role="alert"]');
    expect(alert?.textContent).toContain("Simpanan terakhir gagal");
    expect(alert?.textContent).toContain("Permainan masih dalam memori");
    expect(button("Teruskan")).not.toBeNull();
  });

  it("amaran kekal di menu selepas mesej permainan dipadam sendiri", () => {
    useGameStateStore.getState().createNewGame("Ali");
    useDeliveryStore.getState().notify("Gagal menyimpan", 1);
    saveBackends.current = memory();
    freshMenu();
    act(() => root.render(<MainMenu />));
    act(() => useDeliveryStore.getState().tick(5_000));
    expect(useDeliveryStore.getState().session.interactionMessage).toBeNull();
    expect(container.querySelector('[role="alert"]')?.textContent).toContain("Simpanan terakhir gagal");
  });

  it("tiada kegagalan simpanan → tiada mesej ralat", async () => {
    useGameStateStore.getState().createNewGame("Ali");
    saveBackends.current = memory();
    freshMenu();
    act(() => root.render(<MainMenu />));
    await flush();
    expect(container.querySelector('[role="alert"]')).toBeNull();
  });

  it("permainan dalam memori wujud → Teruskan masuk semula tanpa membaca simpanan", async () => {
    useGameStateStore.getState().createNewGame("Ali");
    saveBackends.current = memory(); // tiada simpanan di disk
    freshMenu();
    act(() => root.render(<MainMenu />));
    await flush();

    const b = button("Teruskan");
    if (!b) throw new Error("butang Teruskan tiada");
    await act(async () => b.click());
    await flush();

    expect(useSceneStore.getState().nextScene).toBe(Scene.GAME);
    expect(useGameStateStore.getState().player?.name).toBe("Ali");
    expect(container.querySelector('[role="alert"]')).toBeNull();
  });

  it("tiada permainan dalam memori → Teruskan memulihkan simpanan di disk", async () => {
    useGameStateStore.getState().createNewGame("Simpanan");
    const save = JSON.parse(JSON.stringify(buildSave(1234)));
    useGameStateStore.setState({ player: null });
    saveBackends.current = memory(save);
    freshMenu();
    act(() => root.render(<MainMenu />));
    await flush();

    const b = button("Teruskan");
    if (!b) throw new Error("butang Teruskan tiada");
    await act(async () => b.click());
    await flush();

    expect(useSceneStore.getState().nextScene).toBe(Scene.GAME);
    expect(useGameStateStore.getState().player?.name).toBe("Simpanan");
  });
});
