// @vitest-environment jsdom
import { joinRoom, leaveRoom, useOnline } from "@/lib/online-client";
import { onlineIdentity, tandaGoogle } from "@/lib/online-identity";
import { enterOnlineWorld, leaveOnlineWorld, returnToOnlineLobby } from "@/lib/online-world";
import { useSceneStore } from "@/store/game";
import { useGameStateStore } from "@/store/gamestate";
import { Scene } from "@/types/scene";
import { SCOOTER_ID } from "@/vehicles/catalog";
import { StrictMode, act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MainMenu } from "./MainMenu";
import { OnlineLobby } from "./OnlineLobby";

// Kanvas 3D tidak boleh dilukis dalam jsdom; `pilih-watak.spec.ts` mengujinya dalam pelayar.
vi.mock("./PratontonKurier", () => ({ PratontonKurier: () => null }));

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

/** Akaun solo diselaraskan dahulu, jadi soket dibuka beberapa giliran selepas butang ditekan. */
const tunggu = (sedia: () => unknown) => act(() => vi.waitFor(() => expect(sedia()).toBeTruthy()));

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

  it("Kembali semasa akaun diselaraskan membatalkan penyertaan bilik", async () => {
    const jawab: ((r: Response) => void)[] = [];
    const fetchRoom = vi.fn((_url: string) => new Promise<Response>((siap) => jawab.push(siap)));
    vi.stubGlobal("fetch", fetchRoom);
    const previousGame = useGameStateStore.getState();
    const previousScene = useSceneStore.getState();
    previousGame.createNewGame("Solo");
    localStorage.setItem("mks-online-nama", "Ali");
    try {
      act(() => root.render(<OnlineLobby />));
      click("Cipta bilik");
      await tunggu(() => jawab.length);
      act(() => host.querySelector<HTMLButtonElement>('[aria-label="Kembali"]')?.click());
      await act(async () => {
        jawab[0](Response.json({ money: 500, xp: 0, vehicles: [] }));
        await new Promise((siap) => setTimeout(siap, 50));
      });
      expect(fetchRoom.mock.calls.map(([url]) => url)).toEqual(["https://example.test/pemain/selaras"]);
      expect(useOnline.getState().status).toBe("luar");
    } finally {
      act(() => {
        useGameStateStore.setState(previousGame, true);
        useSceneStore.setState(previousScene, true);
      });
    }
  });

  it("peranti yang pernah terpaut boleh log masuk Google semula, dan kod pemulihan memasang semula butangnya", async () => {
    vi.stubEnv("VITE_GOOGLE_CLIENT_ID", "klien");
    onlineIdentity();
    tandaGoogle();
    act(() => root.render(<OnlineLobby />));
    click("Log masuk Google semula");
    expect(host.querySelector(".akaun__butang")).not.toBeNull();
    const playerId = "00000000-0000-4000-8000-000000000009";
    vi.stubGlobal("fetch", async () => Response.json({ playerId }));
    const kod = host.querySelector<HTMLInputElement>('input[name="recovery"]');
    if (!kod) throw new Error("Input kod pemulihan tiada");
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(kod, "ABCDEFGHJKMNPQRS");
      kod.dispatchEvent(new Event("input", { bubbles: true }));
    });
    click("Pulihkan kemajuan");
    await act(() => new Promise<void>((siap) => setTimeout(siap, 50)));
    expect(host.textContent).toContain("Kemajuan dipulihkan");
    expect(host.querySelector(".akaun__butang")).toBeNull();
    expect(host.textContent).toContain("Sambung akaun Google");
  });

  it("memaparkan senarai pemain, menyimpan nama dan kembali ke borang selepas keluar", async () => {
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
    await tunggu(() => FakeSocket.current);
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

  it("menghantar pilihan rupa dalam hello dan mengingatinya apabila lobi dibuka semula", async () => {
    const send = vi.fn();
    class FakeSocket extends EventTarget {
      constructor() {
        super();
        socket = this;
      }
      send = send;
      close = vi.fn();
    }
    let socket: FakeSocket | undefined;
    vi.stubGlobal("WebSocket", FakeSocket);
    localStorage.setItem("mks-online-nama", "Ali");
    act(() => root.render(<OnlineLobby />));
    const radio = (value: string) => host.querySelector<HTMLInputElement>(`input[type="radio"][value="${value}"]`);
    act(() => radio("perempuan")?.click());
    act(() => radio("hijau")?.click());
    expect(localStorage.getItem("mks-online-look")).toBe("perempuan-hijau-20000");
    act(() => root.unmount());
    root = createRoot(host);
    act(() => root.render(<OnlineLobby />));
    expect(radio("perempuan")?.checked).toBe(true);
    expect(radio("hijau")?.checked).toBe(true);
    const code = host.querySelector<HTMLInputElement>('input[name="code"]');
    if (!code) throw new Error("Input kod tiada");
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(code, "ABCDEF");
      code.dispatchEvent(new Event("input", { bubbles: true }));
    });
    click("Sertai");
    await tunggu(() => socket);
    act(() => socket?.dispatchEvent(new Event("open")));
    expect(JSON.parse(send.mock.calls[0][0])).toMatchObject({ t: "hello", look: "perempuan-hijau-20000" });
    act(() =>
      socket?.dispatchEvent(
        new MessageEvent("message", {
          data: JSON.stringify({ t: "welcome", v: 1, code: "ABCDEF", you: "a", players: [{ id: "a", name: "Ali" }] }),
        }),
      ),
    );
    click("Keluar bilik");
    expect(radio("perempuan"), "watak terkunci selepas bilik pertama").toBeNull();
    expect(host.textContent).toContain("Watak anda: Perempuan, seragam hijau");
  });

  it("bermula dengan watak solo, tetapi pilihan online yang disimpan didahulukan", () => {
    const dipilih = () => [...host.querySelectorAll<HTMLInputElement>("input:checked")].map((i) => i.value);
    useGameStateStore.getState().createNewGame("Ali", "perempuan-merah");
    act(() => root.render(<OnlineLobby />));
    expect(dipilih()).toEqual(["perempuan", "merah"]);
    act(() => root.unmount());
    root = createRoot(host);
    localStorage.setItem("mks-online-look", "lelaki-hijau");
    act(() => root.render(<OnlineLobby />));
    expect(dipilih()).toEqual(["lelaki", "hijau"]);
    act(() => useGameStateStore.setState({ player: null }));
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
    const previousGame = useGameStateStore.getState();
    previousGame.createNewGame("Solo", "perempuan-merah");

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
        expect(enterOnlineWorld(SCOOTER_ID, "Ali", "lelaki-hijau")).toBe(true);
        useSceneStore.setState({ currentScene: Scene.GAME });
      });
      expect(useGameStateStore.getState().player?.look).toBe("lelaki-hijau");
      expect(host.querySelector('ul[aria-label="Pemain dalam bilik"]')).toBeNull();
      act(() => returnToOnlineLobby());
      expect(useGameStateStore.getState().player?.look).toBe("perempuan-merah");
      expect(useOnline.getState().status).toBe("dalam-bilik");
      expect(FakeSocket.current.close).not.toHaveBeenCalled();
      expect(FakeSocket.current.send).toHaveBeenLastCalledWith(JSON.stringify({ t: "act", a: "lobi" }));
      expect(host.querySelector('ul[aria-label="Pemain dalam bilik"]')?.textContent).toContain("Ali (anda)");
    } finally {
      act(() => {
        leaveOnlineWorld();
        useGameStateStore.setState(previousGame, true);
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
