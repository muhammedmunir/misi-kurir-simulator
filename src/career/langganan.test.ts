import { DELIVERY_ZONES } from "@/lib/delivery-system";
import { useGameStateStore } from "@/store/gamestate";
import { namaPenerima } from "@/world/premises";
import { expect, it } from "vitest";
import { kunjungan, sahLangganan, tahapBerikut, tahapLangganan } from "./langganan";
import { careerForMinutes, nextDay } from "./missions";
import { restoreCareer } from "./restore";

const ID = "zone-delivery-6";

it("tip bermula pada kunjungan kelima dan naik mengikut tahap", () => {
  expect(kunjungan(undefined, ID)).toEqual({ langganan: { [ID]: 1 }, tip: 0, naik: null });
  expect(kunjungan({ [ID]: 4 }, ID)).toMatchObject({ tip: 1, naik: { nama: "Pelanggan tetap" } });
  expect(kunjungan({ [ID]: 5 }, ID)).toMatchObject({ tip: 1, naik: null });
  expect(kunjungan({ [ID]: 29 }, ID)).toMatchObject({ tip: 3, naik: { nama: "Kawan baik" } });
  expect(kunjungan({}, "zone-industri-1")).toBeNull();
  expect(tahapLangganan(4)).toBeUndefined();
  expect(tahapBerikut(30)).toBeUndefined();
});

it("kunjungan kekal selepas hari bertukar dan simpanan dimuat; nilai rosak dibuang", () => {
  const career = nextDay({ ...careerForMinutes(480), langganan: { [ID]: 7 } }, 1500);
  expect(restoreCareer(career, 0, 0).langganan).toEqual({ [ID]: 7 });
  expect(sahLangganan({ [ID]: -1, "zone-delivery-1": 2, lain: 3, "zone-delivery-2": "x" })).toEqual({
    "zone-delivery-1": 2,
  });
});

it("tip masuk ke wang dan pendapatan hari ini, tetapi bukan ke papan pendahulu", () => {
  const g = useGameStateStore.getState;
  g().createNewGame("Tip");
  useGameStateStore.setState((s) => ({ career: { ...s.career, langganan: { [ID]: 4 } } }));
  const wang = g().player?.money ?? 0;
  expect(g().catatKunjungan(ID)).toBe(1);
  expect(g().player?.money).toBe(wang + 1);
  expect(g().player?.hasilSerahan ?? 0).toBe(0);
  expect(g().career.earned).toBe(1);
  expect(g().missionNotice?.text).toBe("Ah Seng: Pelanggan tetap. Tip RM1.00 setiap kunjungan");
});

it("notis pelanggan tetap tidak menggantikan notis ganjaran misi", () => {
  const g = useGameStateStore.getState;
  g().createNewGame("Notis");
  useGameStateStore.setState((s) => ({
    career: { ...s.career, langganan: { [ID]: 4 } },
    missionNotice: { text: "Misi selesai: Hantar parsel" },
  }));
  g().catatKunjungan(ID);
  expect(g().missionNotice?.text).toBe(
    "Misi selesai: Hantar parsel · Ah Seng: Pelanggan tetap. Tip RM1.00 setiap kunjungan",
  );
});

it("setiap alamat mempunyai nama penghuni sendiri", () => {
  const alamat = DELIVERY_ZONES.filter((z) => z.type === "delivery");
  expect(new Set(alamat.map((z) => namaPenerima(z.id))).size).toBe(alamat.length);
});

it("bonus panggilan dibayar sekali, dan hanya sebelum waktunya", () => {
  const g = useGameStateStore.getState;
  g().createNewGame("Panggil");
  const panggilan = { manifest: "m1", zoneId: ID, hingga: 600, bonus: 6 };
  useGameStateStore.setState((s) => ({ worldMinutes: 590, career: { ...s.career, panggilan } }));
  const wang = g().player?.money ?? 0;
  expect(g().jawabPanggilan("zone-delivery-1", "m1")).toBeNull();
  expect(g().jawabPanggilan(ID, "m2")).toBeNull();
  expect(g().jawabPanggilan(ID, "m1")).toBe(6);
  expect(g().jawabPanggilan(ID, "m1")).toBeNull();
  expect(g().player?.money).toBe(wang + 6);
  useGameStateStore.setState((s) => ({ worldMinutes: 601, career: { ...s.career, panggilan } }));
  expect(g().jawabPanggilan(ID, "m1")).toBe(0);
  expect(g().player?.money).toBe(wang + 6);
});
