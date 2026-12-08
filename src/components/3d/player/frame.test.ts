/**
 * Ujian unit gelung substep `stepPlayerFrame` (Pelan 041b E).
 *
 * Bukti bahawa satu bingkai `useFrame` pada mesin perlahan mensimulasikan jumlah
 * masa yang sama dengan masa nyata: peralihan 0.8 s selesai dalam satu panggilan
 * pada delta besar, dan delta yang terlalu panjang diklimkan pada 5 s.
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
    riderOffset: RIDER_OFFSET,
    bicycleMotion: { wheel: 0, crank: 0 },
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

  it("mensimulasikan seluruh delta dalam satu bingkai (tanpa klim 0.05)", () => {
    startMount();
    stepPlayerFrame(0.5, ctx());
    expect(playerMutable.transition?.elapsed).toBeCloseTo(0.5, 5);
    expect(playerMutable.transition).not.toBeNull();
  });

  it("gelung substep berhenti sebaik peralihan tamat (progress 1)", () => {
    startMount();
    stepPlayerFrame(0.4, ctx());
    expect(playerMutable.transition?.elapsed).toBeCloseTo(0.4, 5);
    stepPlayerFrame(0.5, ctx());
    expect(playerMutable.transition).toBeNull();
    expect(playerMutable.seatBlend).toBe(1);
  });

  it("delta terlalu panjang diklimkan pada MAX_FRAME_SIM_S", () => {
    // approachTime besar supaya peralihan belum tamat walaupun 5 s disimulasikan.
    startMount(60);
    stepPlayerFrame(10, ctx());
    expect(playerMutable.transition?.elapsed).toBeCloseTo(5, 5);
  });

  it("delta negatif atau sifar tidak mengundur jam simulasi", () => {
    startMount();
    stepPlayerFrame(0.3, ctx());
    stepPlayerFrame(-1, ctx());
    stepPlayerFrame(0, ctx());
    expect(playerMutable.transition?.elapsed).toBeCloseTo(0.3, 5);
  });

  it("peralihan 0.8 s tamat tepat pada had durasi", () => {
    startMount();
    stepPlayerFrame(MOTOR_TRANSITION_S.mount, ctx());
    expect(playerMutable.transition).toBeNull();
  });
});
