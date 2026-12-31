// @vitest-environment jsdom
import { saveBackends } from "@/save/backend";
import { buildSave } from "@/save/save-schema";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { adaIdentiti, adoptIdentity, createIdentity, onlineIdentity } from "./online-identity";
import { useOnlineWorld } from "./online-world";
import { gantiAkaun, selaraskan } from "./selaras";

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

  it("Ganti dan mula meminta akaun dikosongkan sekali, dan hanya bagi akaun yang dipakai ketika itu", async () => {
    gantiAkaun();
    expect(useGameStateStore.getState().player?.akaun).toBeUndefined();
    onlineIdentity();
    gantiAkaun();
    const { salasilah } = useGameStateStore.getState().player?.akaun ?? {};
    const dihantar = () => JSON.parse(hantar.mock.lastCall?.[1].body).solo;
    hantar.mockImplementation(async () => Response.json({ money: 500, xp: 0, vehicles: ["basikal"] }));
    await selaraskan();
    expect(dihantar()).toMatchObject({ salasilah, ganti: true });
    expect(useGameStateStore.getState().player).toMatchObject({ level: 1, money: 500 });
    await selaraskan();
    expect(dihantar()).toMatchObject({ salasilah });
    expect(dihantar().ganti).toBeUndefined();

    gantiAkaun();
    adoptIdentity(createIdentity());
    await selaraskan();
    expect(dihantar().ganti).toBeUndefined();
  });

  it("beza titik apung tidak memaparkan notis atau mengubah baki", async () => {
    onlineIdentity();
    useGameStateStore.getState().updatePlayer(() => ({ money: 612.37 }));
    useDeliveryStore.setState({ message: undefined } as never);
    hantar.mockImplementation(async () => Response.json({ money: 612.3700000000001, xp: 0, vehicles: [] }));
    const notis = vi.spyOn(useDeliveryStore.getState(), "notify");
    expect(await selaraskan()).toBe(true);
    expect(notis).not.toHaveBeenCalled();
    expect(useGameStateStore.getState().player?.money).toBe(612.37);
    hantar.mockImplementation(async () => Response.json({ money: 612.38, xp: 0, vehicles: [] }));
    await selaraskan();
    expect(notis).toHaveBeenCalledOnce();
    notis.mockRestore();
  });

  it("melupakan identiti hanya apabila rekod sudah dipadam oleh pemain", async () => {
    onlineIdentity();
    hantar.mockImplementation(async () => Response.json({ code: "kunci-salah" }, { status: 403 }));
    expect(await selaraskan()).toBe(false);
    expect(adaIdentiti()).toBe(true);
    hantar.mockImplementation(async () => Response.json({ code: "dipadam" }, { status: 403 }));
    expect(await selaraskan()).toBe(false);
    expect(adaIdentiti()).toBe(false);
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
