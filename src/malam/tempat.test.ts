import { useGameStateStore } from "@/store/gamestate";
import { describe, expect, it } from "vitest";
import { BENGKEL, GERAI, RUMAH, geraiTerdekat, kenderaanDiBengkel, kirimanDi, tempatDi, useTempat } from "./tempat";

describe("tempat waktu malam", () => {
  it("setiap tempat dikenali di kaki lima; dalam main bersama hanya gerai dibuka", () => {
    for (const t of [RUMAH, BENGKEL, ...GERAI]) {
      expect(tempatDi(t.position, false)).toBe(t);
      expect(tempatDi(t.position, true)).toBe(t.jenis === "gerai" ? t : undefined);
    }
    expect(tempatDi({ x: 0, z: 0 }, false)).toBeUndefined();
  });

  it("kiriman jiran di flat yang sama tidak menutup pintu bilik sewa pada waktu malam", () => {
    const kiriman = kirimanDi("zone-delivery-9", "Siti");
    useTempat.setState({ kiriman });
    useGameStateStore.setState({ worldMinutes: 10 * 60 });
    expect(tempatDi(RUMAH.position, false)).toBe(kiriman);
    useGameStateStore.setState({ worldMinutes: 22 * 60 });
    expect(tempatDi(RUMAH.position, false)).toBe(RUMAH);
    useTempat.setState({ kiriman: null });
  });

  it("gerai terdekat ikut kedudukan, dan petak tepi jalan dikira di bengkel", () => {
    for (const g of GERAI) expect(geraiTerdekat(g.parking)).toBe(g);
    expect(kenderaanDiBengkel(BENGKEL.parking)).toBe(true);
    expect(kenderaanDiBengkel(RUMAH.parking)).toBe(false);
  });

  it("makan memberi kesan hingga hujung hari kerja berikutnya dan memerlukan wang", () => {
    const game = () => useGameStateStore.getState();
    game().createNewGame("Kurier Ujian");
    useGameStateStore.setState((s) => ({ worldMinutes: 22 * 60, career: { ...s.career, day: 4 } }));
    game().updatePlayer(() => ({ money: 5 }));
    expect(game().makan(6)).toBe(false);
    game().updatePlayer(() => ({ money: 10 }));
    expect(game().makan(6)).toBe(true);
    expect(game().player?.money).toBe(4);
    expect(game().career.kenyang).toBe(5);
    useGameStateStore.setState((s) => ({ worldMinutes: 60, career: { ...s.career, day: 5 } }));
    expect(game().makan(0)).toBe(true);
    expect(game().career.kenyang).toBe(5);
    game().resetGame();
  });
});
