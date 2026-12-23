// @vitest-environment jsdom
import { saveBackends } from "@/save/backend";
import { buildSave } from "@/save/save-schema";
import { useGameStateStore } from "@/store/gamestate";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { onlineIdentity } from "./online-identity";
import { useOnlineWorld } from "./online-world";
import { selaraskan } from "./selaras";

const asal = saveBackends.current;
let simpanan: unknown = null;
const hantar = vi.fn();

beforeEach(() => {
  vi.stubEnv("VITE_ONLINE_URL", "https://contoh.test");
  vi.stubGlobal("fetch", hantar);
  hantar.mockReset();
  hantar.mockImplementation(async () => Response.json({ money: 900, xp: 130, vehicles: ["basikal", "gen-2-matic"] }));
  simpanan = null;
  saveBackends.current = {
    read: async () => simpanan,
    write: async (data) => {
      simpanan = data;
    },
    clear: async () => {
      simpanan = null;
    },
  };
  useGameStateStore.getState().createNewGame("Ali");
});
afterEach(() => {
  saveBackends.current = asal;
  useOnlineWorld.setState({ active: false });
  useGameStateStore.setState({ player: null });
  localStorage.clear();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("selaraskan akaun solo", () => {
  it("pemain solo tanpa akaun tidak menghantar apa-apa", async () => {
    expect(await selaraskan()).toBe(false);
    expect(hantar).not.toHaveBeenCalled();
  });

  it("menyerap wang, tahap dan kenderaan, kemudian menyimpannya", async () => {
    onlineIdentity();
    expect(await selaraskan()).toBe(true);
    const { player, vehicles } = useGameStateStore.getState();
    expect(player).toMatchObject({ money: 900, level: 2, xp: 30, akaun: { wang: 400, xp: 130 } });
    expect(vehicles.filter((v) => v.owned).map((v) => v.id)).toContain("gen-2-matic");
    expect(simpanan).toMatchObject({ player: { money: 900 } });
  });

  it("mengemas kini simpanan apabila permainan belum dibuka", async () => {
    onlineIdentity();
    simpanan = buildSave(1);
    useGameStateStore.setState({ player: null });
    expect(await selaraskan()).toBe(true);
    expect(simpanan).toMatchObject({ player: { money: 900 } });
    expect(useGameStateStore.getState().player).toBeNull();
  });

  it("tidak menyentuh stor semasa bandar online meminjamnya, dan ralat rangkaian tidak mengubah apa-apa", async () => {
    onlineIdentity();
    hantar.mockImplementationOnce(async () => {
      useOnlineWorld.setState({ active: true });
      return Response.json({ money: 1, xp: 0, vehicles: [] });
    });
    expect(await selaraskan()).toBe(false);
    expect(useGameStateStore.getState().player?.money).toBe(500);
    useOnlineWorld.setState({ active: false });
    hantar.mockRejectedValueOnce(new TypeError("putus"));
    expect(await selaraskan()).toBe(false);
    expect(useGameStateStore.getState().player?.money).toBe(500);
  });
});
