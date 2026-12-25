import { restoreCareer } from "@/career/restore";
import { zoneById } from "@/lib/delivery-system";
import { kirimanDi, tempatDi, useTempat } from "@/malam/tempat";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { mulaMusim } from "@/world/musim";
import { PREMISES, namaPenerima } from "@/world/premises";
import { beforeEach, describe, expect, it } from "vitest";
import { BUKA_BAB, babSeterusnya, kirimanDari, mesejMenunggu, sahCerita } from "./cerita";

const MINAH = "zone-delivery-1";
const HAFIZ = "zone-delivery-4";
const g = useGameStateStore.getState;
const d = useDeliveryStore.getState;

beforeEach(() => {
  mulaMusim("", true);
  useDeliveryStore.getState().reset();
  useTempat.setState({ buka: null, tuju: null, kiriman: null });
  g().createNewGame("Cerita");
  useGameStateStore.setState({ worldMinutes: 10 * 60 });
});

describe("cerita pelanggan", () => {
  it("setiap penghuni mempunyai tiga bab, dan kirimannya menuju ke alamat orang lain", () => {
    const penuh = Object.fromEntries(Object.keys(PREMISES).map((id) => [id, 99]));
    for (const id of Object.keys(PREMISES)) {
      const bab = [0, 1, 2].map((n) => babSeterusnya(id, penuh, { [id]: n }));
      expect(bab.every(Boolean)).toBe(true);
      expect(bab.map((b) => !!b?.kiriman)).toEqual([false, true, false]);
      expect(bab[2]?.hadiah).toBeGreaterThan(0);
      expect(babSeterusnya(id, penuh, { [id]: 3 })).toBeNull();
      const { ke, upah } = kirimanDari(id) ?? { ke: "", upah: 0 };
      expect(ke).not.toBe(id);
      expect(PREMISES[ke]).toBeDefined();
      expect(upah).toBeLessThanOrEqual(20);
    }
  });

  it("mesej dibuka mengikut kunjungan, satu bab pada satu masa", () => {
    expect(mesejMenunggu({ [MINAH]: BUKA_BAB[0] - 1 })).toEqual([]);
    expect(mesejMenunggu({ [MINAH]: 99 })).toHaveLength(1);
    expect(mesejMenunggu({ [MINAH]: 7 }, { [MINAH]: 1 })).toEqual([]);
    expect(mesejMenunggu({ [MINAH]: 8 }, { [MINAH]: 1 })[0]).toMatchObject({ nama: "Mak Minah", dari: MINAH });
  });

  it("notis muncul sekali sahaja, ketika mesej baharu dibuka", () => {
    useGameStateStore.setState((s) => ({ career: { ...s.career, langganan: { [MINAH]: 2 } } }));
    g().catatKunjungan(MINAH);
    expect(g().missionNotice?.text).toBe("Mak Minah menghantar mesej kepada anda");
    useGameStateStore.setState({ missionNotice: null });
    g().catatKunjungan(MINAH);
    expect(g().missionNotice).toBeNull();
  });

  it("hadiah dibayar sekali", () => {
    useGameStateStore.setState((s) => ({
      career: { ...s.career, langganan: { [MINAH]: 16 }, cerita: { [MINAH]: 2 } },
    }));
    const wang = g().player?.money ?? 0;
    g().tamatBab(MINAH, 10);
    g().tamatBab(MINAH, 10);
    expect(g().player?.money).toBe(wang + 10);
  });

  it("kiriman diambil di pintu penghantar, disimpan, dan tamat di pintu penerima", () => {
    mulaMusim("?musim=raya", true);
    useGameStateStore.setState((s) => ({
      career: { ...s.career, langganan: { [MINAH]: 8 }, cerita: { [MINAH]: 1 } },
    }));
    const tempat = kirimanDi(MINAH, namaPenerima(MINAH));
    useTempat.setState({ kiriman: tempat });
    expect(tempatDi(tempat.position, false)).toBe(tempat);
    expect(tempatDi(tempat.position, true)).toBeUndefined();
    expect(d().ambilKiriman(MINAH, 1_000)).toBe(true);
    expect(useTempat.getState().kiriman).toBeNull();
    const [p] = d().session.cargo;
    expect(p).toMatchObject({ khas: MINAH, makanan: 12, receiverName: "Hafiz" });
    expect(d().session.targets[p.id]).toBe(HAFIZ);
    expect(d().ambilKiriman(MINAH, 1_000), "satu pada satu masa").toBe(false);

    const zon = zoneById(HAFIZ);
    if (!zon) throw new Error("zon");
    d().setNearbyZone(zon);
    d().interact(2_000, { onFoot: true });
    d().takeProof();
    d().confirmHandover(3_000);
    expect(d().session).toMatchObject({ phase: "idle", cargo: [] });
    expect(d().session.completeMessage).toMatch(/^Kiriman sampai!/);
    expect(d().session.completeMessage, "duit raya yang dibayar turut disebut").toContain("duit raya RM2.00");
    expect(g().career.cerita).toEqual({ [MINAH]: 2 });
    expect(g().missionNotice?.text).toContain("Hafiz: “Mak Minah memang tak pernah lupa orang.");
  });

  it("alamat yang sudah tutup tidak menyerahkan kiriman", () => {
    useGameStateStore.setState({ worldMinutes: 22 * 60 });
    expect(d().ambilKiriman(MINAH, 1_000)).toBe(false);
  });

  it("simpanan yang rosak dibersihkan", () => {
    expect(sahCerita({ [MINAH]: 2, [HAFIZ]: 9, lain: 1 })).toEqual({ [MINAH]: 2 });
    expect(restoreCareer({ ...g().career, cerita: { [MINAH]: 1 } }, 0, 0).cerita).toEqual({ [MINAH]: 1 });
  });
});
