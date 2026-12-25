import { gabungSolo } from "@/bersama/akaun";
import { jumlahXP, tahapDaripada } from "@/career/tahap";
import { createPlayer } from "@/store/gamestate";
import { newGameVehicles } from "@/vehicles/garage";
import { describe, expect, it } from "vitest";
import { laporan, serap } from "./akaun-solo";

const S = "11111111-1111-4111-8111-111111111111";

describe("satu akaun: sisi solo", () => {
  it("jumlah XP dan tahap boleh ditukar pergi balik", () => {
    for (const jumlah of [0, 99, 100, 230, 5_000, 123_456]) expect(jumlahXP(tahapDaripada(jumlah))).toBe(jumlah);
  });

  it("wang online masuk ke solo sekali sahaja, dan wang solo semasa menunggu tidak hilang", () => {
    const { vehicles } = newGameVehicles();
    let player = { ...createPlayer("Ali"), money: 800, xp: 40 };
    let akaun = gabungSolo({ money: 500, xp: 0, vehicles: ["gen-2-matic"] }, laporan(player, vehicles, S), 0).akaun;
    akaun = { ...akaun, money: akaun.money + 200, xp: akaun.xp + 90 };

    const dihantar = laporan(player, vehicles, S);
    const gabung = gabungSolo(akaun, dihantar, 1_000).akaun;
    player = { ...player, money: player.money + 25 };
    const hasil = serap(player, vehicles, dihantar, gabung);
    expect(hasil.player).toMatchObject({ money: 1_025, level: 2, xp: 30 });
    expect(hasil.vehicles.find((v) => v.id === "gen-2-matic")?.owned).toBe(true);

    // Pusingan seterusnya hanya membawa RM25 itu, dan selepasnya kedua-dua pihak sama.
    const kedua = laporan(hasil.player, hasil.vehicles, S);
    const akhir = gabungSolo(gabung, kedua, 2_000).akaun;
    expect(akhir.money).toBe(1_025);
    expect(akhir.xp).toBe(130);
    expect(serap(hasil.player, hasil.vehicles, kedua, akhir).player.money).toBe(1_025);
  });

  it("baki solo tidak pernah menjadi negatif", () => {
    const { vehicles } = newGameVehicles();
    const player = { ...createPlayer("Ali"), money: 500 };
    const dihantar = laporan(player, vehicles, S);
    const hasil = serap({ ...player, money: 10 }, vehicles, dihantar, { money: 100, xp: 0, vehicles: [] });
    expect(hasil.player.money).toBe(0);
    expect(laporan(hasil.player, hasil.vehicles, S).bersihWang).toBe(10);
  });
});
