/**
 * Ujian unit gelung substep `stepPlayerFrame` (Pelan 041b E).
 *
 * Bukti bahawa satu bingkai `useFrame` pada mesin perlahan mensimulasikan jumlah
 * masa yang sama dengan masa nyata sehingga had selamat: delta sehingga 0.25 s
 * disimulasikan sepenuhnya dalam substep 0.05 s, dan delta yang lebih panjang
 * diklimkan pada 0.25 s supaya satu bingkai tidak boleh mensimulasikan masa
 * jauh lebih panjang daripada masa nyatanya (elak spiral kelambatan pada mesin
 * perlahan: kerja substep menambah masa bingkai → delta seterusnya lebih besar).
 */
import { Group, Vector3 } from "three";
import { beforeEach, describe, expect, it } from "vitest";
import { MOTOR_TRANSITION_S } from "../motor-transition";
import { RIDER_OFFSET } from "./constants";
import { stepPlayerFrame } from "./frame";
import { playerMutable } from "./state";

/** Konteks minimum: hanya akar kurier diperlukan oleh `stepPlayerFrame`. */
function ctx() {
  return {
    refs: {
      player: new Group(),
      motor: null,
      rider: null,
      parcel: null,
      boxes: [],
      sack: null,
    },
    bicycle: false,
    mini: false,
    riderOffset: RIDER_OFFSET,
  };
}

/** Permutasi keadaan pemain supaya setiap ujian bermula bersih. */
function resetPlayer() {
  const s = playerMutable;
  s.transition = null;
  s.onFoot = true;
  s.pos.set(0, 0, 0);
  s.vel = { x: 0, z: 0 };
  s.transitionPosition.set(0, 0, 0);
  s.seatBlend = 0;
  s.transitionHeading = 0;
  s.bicycleWheel = 0;
  s.bicycleCrank = 0;
  s.motor.speed = 0;
}

/** Peralihan naik dengan masa menyusul 0 supaya `elapsed` terus ke permulaan duduk. */
function startMount(approachTime = 0) {
  const s = playerMutable;
  s.onFoot = false;
  s.pos.set(2, 0, 2);
  s.transition = {
    kind: "mounting",
    elapsed: 0,
    start: new Vector3(0, 0, 0),
    side: new Vector3(1, 0, 1),
    end: new Vector3(2, 0, 2),
    approachTime,
  };
  s.transitionPosition.set(0, 0, 0);
  s.seatBlend = 0;
}

describe("stepPlayerFrame substep", () => {
  beforeEach(resetPlayer);

  it("mensimulasikan seluruh delta dalam satu bingkai sehingga had 0.25 s (tanpa klim 0.05)", () => {
    startMount();
    stepPlayerFrame(0.25, ctx());
    expect(playerMutable.transition?.elapsed).toBeCloseTo(0.25, 5);
    expect(playerMutable.transition).not.toBeNull();
  });

  it("gelung substep berhenti sebaik peralihan tamat (progress 1)", () => {
    startMount();
    stepPlayerFrame(0.25, ctx());
    expect(playerMutable.transition?.elapsed).toBeCloseTo(0.25, 5);
    stepPlayerFrame(0.25, ctx());
    expect(playerMutable.transition?.elapsed).toBeCloseTo(0.5, 5);
    stepPlayerFrame(0.25, ctx());
    expect(playerMutable.transition?.elapsed).toBeCloseTo(0.75, 5);
    stepPlayerFrame(0.25, ctx());
    expect(playerMutable.transition).toBeNull();
    expect(playerMutable.seatBlend).toBe(1);
  });

  it("delta terlalu panjang diklimkan pada 0.25 s simulasi per bingkai", () => {
    // approachTime besar supaya peralihan belum tamat walaupun had penuh disimulasikan.
    startMount(60);
    stepPlayerFrame(10, ctx());
    expect(playerMutable.transition?.elapsed).toBeCloseTo(0.25, 5);
  });

  it("delta negatif atau sifar tidak mengundur jam simulasi", () => {
    startMount();
    stepPlayerFrame(0.25, ctx());
    stepPlayerFrame(-1, ctx());
    stepPlayerFrame(0, ctx());
    expect(playerMutable.transition?.elapsed).toBeCloseTo(0.25, 5);
  });

  it("peralihan 0.8 s tamat tepat pada had durasi (beberapa bingkai)", () => {
    startMount();
    const frames = Math.ceil(MOTOR_TRANSITION_S.mount / 0.25);
    for (let i = 0; i < frames; i++) stepPlayerFrame(0.25, ctx());
    expect(playerMutable.transition).toBeNull();
  });
});
