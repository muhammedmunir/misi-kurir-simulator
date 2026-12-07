import { createSession } from "@/lib/delivery-system";
import { getActionButton, getInteractButtonInfo } from "@/lib/interact-button";
import { CAFE, DESK, SHOP, deliveringTo } from "@/test/delivery-fixtures";
import type { DeliverySession } from "@/types/delivery";
import { describe, expect, it } from "vitest";

function withSession(overrides: Partial<DeliverySession>): DeliverySession {
  return { ...createSession(), ...overrides };
}

describe("getInteractButtonInfo — sepadan dengan interact()", () => {
  const now = 50_000;

  it("tiada zon → 'Tiada zon' walaupun cooldown", () => {
    expect(getInteractButtonInfo({ ...createSession(), cooldownUntil: now + 1 }, now).label).toBe("Tiada zon");
  });

  it("meja gudang semasa idle → BUKA GUDANG", () => {
    expect(getInteractButtonInfo(withSession({ nearbyZone: DESK }), now)).toEqual({
      label: "BUKA GUDANG",
      enabled: true,
    });
  });

  it("meja gudang semasa menghantar → nyahaktif", () => {
    expect(getInteractButtonInfo({ ...deliveringTo([SHOP]), nearbyZone: DESK }, now)).toEqual({
      label: "Hantar dulu",
      enabled: false,
    });
  });

  it("alamat paket semasa menghantar → SERAH PAKET", () => {
    expect(getInteractButtonInfo({ ...deliveringTo([SHOP]), nearbyZone: SHOP }, now)).toEqual({
      label: "SERAH PARSEL",
      enabled: true,
      needsOnFoot: true,
    });
  });

  it("alamat lain semasa menghantar → Bukan sini", () => {
    expect(getInteractButtonInfo({ ...deliveringTo([SHOP]), nearbyZone: CAFE }, now)).toEqual({
      label: "Bukan sini",
      enabled: false,
    });
  });

  it("zon penghantaran tanpa kargo → Tiada paket", () => {
    expect(getInteractButtonInfo(withSession({ nearbyZone: SHOP }), now).label).toBe("Tiada parsel");
  });

  it("cooldown dalam zon → Tunggu...", () => {
    expect(getInteractButtonInfo(withSession({ nearbyZone: DESK, cooldownUntil: now + 1 }), now).label).toBe(
      "Tunggu...",
    );
  });
});

describe("getActionButton — keutamaan sama seperti performInteract()", () => {
  const ambil = { label: "AMBIL PAKET", enabled: true };
  const tunggu = { label: "Tunggu...", enabled: false };
  const tiadaZon = { label: "Tiada zon", enabled: false };
  const hantarDulu = { label: "Hantar dulu", enabled: false };

  it("tindakan penghantaran menang walaupun dekat motor", () => {
    expect(getActionButton(ambil, { onFoot: true, nearMotor: true, speed: 0 })).toEqual(ambil);
  });

  it("cooldown menyekat naik/turun motor", () => {
    expect(getActionButton(tunggu, { onFoot: false, nearMotor: false, speed: 0 })).toEqual(tunggu);
    expect(getActionButton(tunggu, { onFoot: true, nearMotor: true, speed: 0 })).toEqual(tunggu);
  });

  it("atas motor masih bergerak → BERHENTI DULU, nyahaktif", () => {
    expect(getActionButton(tiadaZon, { onFoot: false, nearMotor: false, speed: 5 })).toEqual({
      label: "BERHENTI DULU",
      enabled: false,
    });
  });

  it("atas motor + tiada tindakan → TURUN MOTOR", () => {
    expect(getActionButton(tiadaZon, { onFoot: false, nearMotor: false, speed: 0 })).toEqual({
      label: "TURUN MOTOR",
      enabled: true,
    });
  });

  it("berjalan dekat motor + tiada tindakan → NAIK MOTOR (termasuk di zon pickup dengan paket)", () => {
    const naik = { label: "NAIK MOTOR", enabled: true };
    expect(getActionButton(tiadaZon, { onFoot: true, nearMotor: true, speed: 0 })).toEqual(naik);
    expect(getActionButton(hantarDulu, { onFoot: true, nearMotor: true, speed: 0 })).toEqual(naik);
  });

  it("berjalan jauh dari motor + tiada tindakan → label penghantaran, nyahaktif", () => {
    expect(getActionButton(tiadaZon, { onFoot: true, nearMotor: false, speed: 0 })).toEqual(tiadaZon);
  });
});

describe("getActionButton — label kereta (MASUK/KELUAR KERETA, pelan 041 D4)", () => {
  const tiadaZon = { label: "Tiada zon", enabled: false };

  it("berjalan dekat kereta → MASUK KERETA", () => {
    expect(getActionButton(tiadaZon, { onFoot: true, nearMotor: true, speed: 0, vehicle: "kereta" })).toEqual({
      label: "MASUK KERETA",
      enabled: true,
    });
  });

  it("di dalam kereta + tiada tindakan → KELUAR KERETA", () => {
    expect(getActionButton(tiadaZon, { onFoot: false, nearMotor: false, speed: 0, vehicle: "kereta" })).toEqual({
      label: "KELUAR KERETA",
      enabled: true,
    });
  });

  it("di dalam kereta masih bergerak → BERHENTI DULU, nyahaktif", () => {
    expect(getActionButton(tiadaZon, { onFoot: false, nearMotor: false, speed: 5, vehicle: "kereta" })).toEqual({
      label: "BERHENTI DULU",
      enabled: false,
    });
  });

  it("tindakan SERAH PARSEL perlukan kaki → KELUAR KERETA walaupun di dalam kereta", () => {
    const serah = { label: "SERAH PARSEL", enabled: true, needsOnFoot: true };
    expect(getActionButton(serah, { onFoot: false, nearMotor: false, speed: 0, vehicle: "kereta" })).toEqual({
      label: "KELUAR KERETA",
      enabled: true,
    });
  });

  it("motor dan basikal kekal NAIK/TURUN (kontrak 013/037/005)", () => {
    expect(getActionButton(tiadaZon, { onFoot: true, nearMotor: true, speed: 0, vehicle: "motor" }).label).toBe(
      "NAIK MOTOR",
    );
    expect(getActionButton(tiadaZon, { onFoot: false, nearMotor: false, speed: 0, vehicle: "motor" }).label).toBe(
      "TURUN MOTOR",
    );
    expect(getActionButton(tiadaZon, { onFoot: true, nearMotor: true, speed: 0, vehicle: "basikal" }).label).toBe(
      "NAIK BASIKAL",
    );
    expect(getActionButton(tiadaZon, { onFoot: false, nearMotor: false, speed: 0, vehicle: "basikal" }).label).toBe(
      "TURUN BASIKAL",
    );
  });
});
