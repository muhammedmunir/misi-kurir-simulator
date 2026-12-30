import { saveBackends } from "@/save/backend";
import { useSceneStore } from "@/store/game";
import { useMuat } from "@/store/muat";
import { Scene } from "@/types/scene";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type Sdk, diCrazyGames, sambungSdk } from "./crazygames";
import { useBisu } from "./portal";

const asal = saveBackends.current;
afterEach(() => {
  saveBackends.current = asal;
  useBisu.setState({ bisu: false });
  useMuat.setState({ siap: false });
  useSceneStore.setState({ currentScene: Scene.MENU, nextScene: null });
});

function sdkTiruan(simpanan: Record<string, string> = {}) {
  const log: string[] = [];
  let tukarAkaun = () => {};
  let tukarTetapan = (_: { muteAudio?: boolean }) => {};
  const catat = (nama: string) => () => void log.push(nama);
  const sdk: Sdk = {
    environment: "crazygames",
    init: async () => {},
    data: {
      getItem: (k) => simpanan[k] ?? null,
      setItem: (k, v) => {
        simpanan[k] = v;
      },
      removeItem: (k) => {
        delete simpanan[k];
      },
    },
    game: {
      settings: { muteAudio: true },
      addSettingsChangeListener: (d) => {
        tukarTetapan = d;
      },
      loadingStart: catat("muat"),
      loadingStop: catat("siap"),
      gameplayStart: catat("main"),
      gameplayStop: catat("henti"),
    },
    user: {
      addAuthListener: (d) => {
        tukarAkaun = d;
      },
    },
  };
  return { sdk, simpanan, log, akaun: () => tukarAkaun(), tetapan: (b: boolean) => tukarTetapan({ muteAudio: b }) };
}

describe("SDK CrazyGames", () => {
  it("hanya hidup di laman CrazyGames", () => {
    const di = (hostname: string, search = "") => diCrazyGames({ hostname, search });
    expect(
      ["www.crazygames.com", "abc.game-files.crazygames.com", "www.crazygames.com.br", "www.crazygames.fr"].map((h) =>
        di(h),
      ),
    ).toEqual([true, true, true, true]);
    expect(
      ["muhammedmunir.github.io", "crazygames.com.penipu.net", "bukancrazygames.com", "localhost"].map((h) => di(h)),
    ).toEqual([false, false, false, false]);
    expect(di("localhost", "?sdk=1")).toBe(true);
  });

  it("menyimpan ke akaun, dan berhenti sebaik akaun bertukar", async () => {
    const t = sdkTiruan();
    const muatSemula = vi.fn();
    sambungSdk(t.sdk, muatSemula);
    await saveBackends.current.write({ wang: 5 });
    expect(await saveBackends.current.read()).toEqual({ wang: 5 });
    t.akaun();
    expect(muatSemula).toHaveBeenCalledOnce();
    await expect(saveBackends.current.write({ wang: 9 })).rejects.toThrow();
    expect(JSON.parse(t.simpanan.simpanan ?? "")).toEqual({ wang: 5 });
  });

  it("kekal pada simpanan pelayar apabila simpanan portal tidak dihidupkan", () => {
    const { sdk } = sdkTiruan();
    sdk.data.getItem = () => {
      throw { code: "dataModuleDisabled" };
    };
    sambungSdk(sdk);
    expect(saveBackends.current).toBe(asal);
  });

  it("memberitahu bila memuat dan bermain, sekali setiap perubahan", () => {
    const { sdk, log } = sdkTiruan();
    sambungSdk(sdk);
    useSceneStore.setState({ currentScene: Scene.GAME });
    expect(log).toEqual(["muat"]);
    useMuat.setState({ siap: true });
    useMuat.setState({ bahagian: 1 });
    useSceneStore.setState({ currentScene: Scene.MENU });
    expect(log).toEqual(["muat", "siap", "main", "henti"]);
  });

  it("mengikut arahan senyap portal", () => {
    const t = sdkTiruan();
    sambungSdk(t.sdk);
    expect(useBisu.getState().bisu).toBe(true);
    t.tetapan(false);
    expect(useBisu.getState().bisu).toBe(false);
  });
});
