// @vitest-environment jsdom
import { joinRoom, leaveRoom, useOnline } from "@/lib/online-client";
import { enterOnlineWorld, leaveOnlineWorld, returnToOnlineLobby } from "@/lib/online-world";
import { useSceneStore } from "@/store/game";
import { Scene } from "@/types/scene";
import { SCOOTER_ID } from "@/vehicles/catalog";
import { StrictMode, act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MainMenu } from "./MainMenu";
import { OnlineLobby } from "./OnlineLobby";

let root: Root;
let host: HTMLDivElement;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubEnv("VITE_ONLINE_URL", "https://example.test");
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  leaveRoom();
  localStorage.clear();
  host.remove();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

function click(label: string) {
  const button = [...host.querySelectorAll("button")].find((item) => item.textContent?.trim() === label);
  if (!button) throw new Error(`Butang tidak ditemui: ${label}`);
  act(() => button.click());
}

describe("lobi online", () => {
  it("menolak nama dan kod tidak sah tanpa rangkaian, dengan satu alert", () => {
    const fetchRoom = vi.fn();
    const socket = vi.fn();
    vi.stubGlobal("fetch", fetchRoom);
    vi.stubGlobal("WebSocket", socket);
    act(() => root.render(<OnlineLobby />));
    click("Cipta bilik");
    expect(host.querySelector('[role="alert"]')?.textContent).toMatch(/nama/i);
    act(() => root.unmount());
    root = createRoot(host);
    localStorage.setItem("mks-online-nama", "Ali");
    act(() => root.render(<OnlineLobby />));
    act(() => useOnline.setState({ error: "Ralat rangkaian sebelumnya" }));
    click("Sertai");
    expect(host.querySelectorAll('[role="alert"]')).toHaveLength(1);
    expect(host.querySelector('[role="alert"]')?.textContent).toContain("6 aksara");
    expect(fetchRoom).not.toHaveBeenCalled();
    expect(socket).not.toHaveBeenCalled();
  });

  it("memaparkan senarai pemain, menyimpan nama dan kembali ke borang selepas keluar", () => {
    const close = vi.fn();
    class FakeSocket extends EventTarget {
      static current: FakeSocket;
      constructor() {
        super();
        FakeSocket.current = this;
      }
      close(code: number) {
        close(code);
      }
    }
    vi.stubGlobal("WebSocket", FakeSocket);
    localStorage.setItem("mks-online-nama", " Ali ");
    act(() => root.render(<OnlineLobby />));
    const codeInput = host.querySelector<HTMLInputElement>('input[name="code"]');
    if (!codeInput) throw new Error("Input kod tiada");
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(codeInput, "ABCDEF");
      codeInput.dispatchEvent(new Event("input", { bubbles: true }));
    });
    click("Sertai");
    act(() =>
      FakeSocket.current.dispatchEvent(
        new MessageEvent("message", {
          data: JSON.stringify({
            t: "welcome",
            v: 1,
            code: "ABCDEF",
            you: "a",
            players: [
              { id: "a", name: "Ali" },
              { id: "b", name: "Siti" },
            ],
          }),
        }),
      ),
    );
    const players = host.querySelectorAll('ul[aria-label="Pemain dalam bilik"] li');
    expect([...players].map((item) => item.textContent)).toEqual(["Ali (anda)", "Siti"]);
    expect(host.querySelector("output")?.textContent).toBe("2/8 pemain");
    expect(localStorage.getItem("mks-online-nama")).toBe("Ali");
    click("Keluar bilik");
    expect(close).toHaveBeenCalledWith(1000);
    expect(host.querySelector('input[name="nickname"]')).not.toBeNull();
  });

  it("mengekalkan bilik dan soket selepas kembali dari dunia di bawah StrictMode", () => {
    class FakeSocket extends EventTarget {
      static current: FakeSocket;
      static readonly OPEN = 1;
      readyState = FakeSocket.OPEN;
      send = vi.fn();
      close = vi.fn();
      constructor() {
        super();
        FakeSocket.current = this;
      }
    }
    vi.stubGlobal("WebSocket", FakeSocket);
    const previousScene = useSceneStore.getState();

    function SceneView() {
      const scene = useSceneStore((state) => state.currentScene);
      return scene === Scene.ONLINE ? <OnlineLobby /> : null;
    }

    try {
      act(() => {
        useSceneStore.setState({ currentScene: Scene.ONLINE });
        root.render(
          <StrictMode>
            <SceneView />
          </StrictMode>,
        );
      });
      act(() => {
        joinRoom("ABCDEF", "Ali");
        FakeSocket.current.dispatchEvent(
          new MessageEvent("message", {
            data: JSON.stringify({ t: "welcome", v: 1, code: "ABCDEF", you: "a", players: [{ id: "a", name: "Ali" }] }),
          }),
        );
      });
      expect(useOnline.getState().status).toBe("dalam-bilik");
      act(() => {
        expect(enterOnlineWorld(SCOOTER_ID, "Ali")).toBe(true);
        useSceneStore.setState({ currentScene: Scene.GAME });
      });
      expect(host.querySelector('ul[aria-label="Pemain dalam bilik"]')).toBeNull();
      act(() => returnToOnlineLobby());
      expect(useOnline.getState().status).toBe("dalam-bilik");
      expect(FakeSocket.current.close).not.toHaveBeenCalled();
      expect(FakeSocket.current.send).toHaveBeenLastCalledWith(JSON.stringify({ t: "act", a: "lobi" }));
      expect(host.querySelector('ul[aria-label="Pemain dalam bilik"]')?.textContent).toContain("Ali (anda)");
    } finally {
      act(() => {
        leaveOnlineWorld();
        useSceneStore.setState(previousScene, true);
      });
    }
  });

  it("menyembunyikan butang Main bersama apabila URL tidak ditetapkan", async () => {
    vi.stubEnv("VITE_ONLINE_URL", "");
    await act(async () => root.render(<MainMenu />));
    expect(host.querySelector("h1")?.textContent).toBe("MISI KURIR");
    expect([...host.querySelectorAll("button")].some((button) => button.textContent?.includes("Main bersama"))).toBe(
      false,
    );
  });
});
