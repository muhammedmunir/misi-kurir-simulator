import { useOnlineWorld } from "@/lib/online-world";
import { createPlayer, useGameStateStore } from "@/store/gamestate";
import { beforeEach, expect, it, vi } from "vitest";
import { COLLIDERS } from "./colliders";
import { langgar, lupaLanggar } from "./langgar";
import { playerMutable } from "./state";
import { stepVehicle } from "./vehicle";

const reputasi = () => useGameStateStore.getState().player?.reputation;

beforeEach(() => {
  lupaLanggar();
  useGameStateStore.setState({
    player: { ...createPlayer("Ali"), money: 100, reputation: 50, successfulDeliveries: 10 },
  });
});

it("melanggar orang tetap dikira walaupun kenderaan baru sahaja terkena benda", () => {
  expect(langgar("benda", 14)).toBe("goyang");
  expect(reputasi()).toBe(50);
  expect(langgar("orang", 14)).toBe("goyang");
  expect(reputasi()).toBe(47);
  expect(useGameStateStore.getState().player?.money).toBe(90);
});

it("satu kemalangan dikira sekali", () => {
  langgar("orang", 14);
  langgar("orang", 14);
  langgar("benda", 14);
  expect(reputasi()).toBe(47);
  expect(playerMutable.jatuh).toBeNull();
});

it("dalam bilik online penunggang jatuh tanpa kos wang, reputasi atau keadaan kenderaan", () => {
  const { active } = useOnlineWorld.getState();
  useOnlineWorld.setState({ active: true });
  const sebelum = useGameStateStore.getState();
  expect(langgar("orang", 80)).toBe("jatuh");
  const selepas = useGameStateStore.getState();
  useOnlineWorld.setState({ active });
  expect(playerMutable.jatuh).not.toBeNull();
  expect(selepas.player).toEqual(sebelum.player);
  expect(selepas.vehicles).toEqual(sebelum.vehicles);
});

it("kurier yang masih belajar tidak didenda, tetapi kemalangannya masih berlaku", () => {
  useGameStateStore.setState({ player: { ...createPlayer("Ali"), money: 100, reputation: 50 } });
  const keadaan = () => useGameStateStore.getState().vehicles.find((v) => v.owned)?.condition ?? 0;
  const mula = keadaan();
  expect(langgar("kenderaan", 80)).toBe("jatuh");
  expect(playerMutable.jatuh).not.toBeNull();
  expect(useGameStateStore.getState().player).toMatchObject({ money: 100, reputation: 50 });
  // Kenderaannya rosak separuh daripada biasa.
  const rosakBelajar = mula - keadaan();
  lupaLanggar();
  useGameStateStore.setState((s) => ({
    player: s.player && { ...s.player, successfulDeliveries: 10 },
    vehicles: s.vehicles.map((v) => ({ ...v, condition: mula })),
  }));
  langgar("kenderaan", 80);
  expect(rosakBelajar).toBeGreaterThan(0);
  expect(mula - keadaan()).toBeGreaterThanOrEqual(rosakBelajar * 2 - 1);
});

it("motor yang tepat pada tiang lampu lepas dengan menekan kuasa sahaja, tanpa rosak berulang kali", () => {
  useGameStateStore.setState((s) => ({
    player: { ...createPlayer("Ali"), successfulDeliveries: 20 },
    vehicles: s.vehicles.map((v) => ({ ...v, condition: 100 })),
  }));
  const { motor } = playerMutable;
  const tiang = COLLIDERS.filter((c) => c.maxX - c.minX < 0.6 && c.maxZ - c.minZ < 0.6).slice(0, 40);
  expect(tiang.length).toBeGreaterThan(20);
  let lepas = 0;
  for (const c of tiang) {
    lupaLanggar();
    const [x, z] = [(c.minX + c.maxX) / 2, c.minZ - 1];
    Object.assign(motor, { x, z, heading: 0.004, speed: 0 });
    for (let i = 0; i < 120; i++)
      stepVehicle({ forward: 1, right: 0, sprint: false, brake: false } as never, false, 0.05);
    if (Math.hypot(motor.x - x, motor.z - z) > 2.5) lepas++;
  }
  expect(lepas / tiang.length, "tiang yang boleh dilepasi").toBeGreaterThan(0.9);

  lupaLanggar();
  const keadaan = () => useGameStateStore.getState().vehicles.find((v) => v.owned)?.condition ?? 0;
  useGameStateStore.setState((s) => ({ vehicles: s.vehicles.map((v) => ({ ...v, condition: 100 })) }));
  const jam = vi.spyOn(performance, "now");
  for (let t = 0; t < 5; t++) {
    jam.mockReturnValue(1e6 + t * 3000);
    langgar("benda", 15);
  }
  jam.mockRestore();
  expect(keadaan(), "lima hentakan pada benda yang sama dikira sekali").toBeGreaterThan(95);
  expect(keadaan()).toBeLessThan(100);
});
