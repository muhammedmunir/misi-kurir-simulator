/**
 * Pelan 031 C — naik/turun motor beranimasi. Ditulis oleh perancang. C9 TIDAK boleh menyunting fail ini.
 *
 * Reka bentuk:
 * - Keadaan logik bertukar SERTA-MERTA bila E/butang ditekan (`isOnFoot()` berubah pada tekanan itu),
 *   supaya simpanan, HUD dan label tindakan kekal konsisten.
 * - Animasi ialah peralihan visual `mounting`/`dismounting`. Semasa peralihan, E/butang diabaikan dan
 *   motor tidak bergerak.
 * - `finishMotorTransition()` menamatkan peralihan serta-merta (untuk ujian dan API dev).
 */
import { finishMotorTransition, performInteract, playerState } from "@/components/3d/PlayerController";
import { MOTOR_TRANSITION_S, motorTransitionProgress } from "@/components/3d/motor-transition";
import { useDeliveryStore } from "@/store/delivery";
import { SHOP, deliveringTo, testDeps } from "@/test/delivery-fixtures";
import { describe, expect, it } from "vitest";

describe("tempoh dan lengkung peralihan", () => {
  it("naik dan turun masing-masing 0.6–2.2 s", () => {
    // Pelan 057c: had lama 0.9 s memaksa langkah naik terlalu laju untuk nampak semula jadi.
    for (const d of [MOTOR_TRANSITION_S.mount, MOTOR_TRANSITION_S.dismount]) {
      expect(d).toBeGreaterThanOrEqual(0.6);
      expect(d).toBeLessThanOrEqual(2.2);
    }
  });

  it("progress 0 → 1, monoton, diklamp, dan bermula/berakhir perlahan (ease-in-out)", () => {
    const d = MOTOR_TRANSITION_S.mount;
    expect(motorTransitionProgress(0, d)).toBe(0);
    expect(motorTransitionProgress(-1, d)).toBe(0);
    expect(motorTransitionProgress(d, d)).toBe(1);
    expect(motorTransitionProgress(d * 3, d)).toBe(1);
    let prev = 0;
    for (let i = 1; i <= 50; i++) {
      const p = motorTransitionProgress((d * i) / 50, d);
      expect(p).toBeGreaterThanOrEqual(prev);
      prev = p;
    }
    expect(motorTransitionProgress(d * 0.05, d)).toBeLessThan(0.05);
    expect(motorTransitionProgress(d * 0.95, d)).toBeGreaterThan(0.95);
  });
});

describe("E semasa peralihan diabaikan", () => {
  it("naik → mounting (E diabaikan) → selesai → turun → dismounting (E diabaikan) → selesai", () => {
    useDeliveryStore.setState({
      deps: testDeps(),
      session: { ...deliveringTo([SHOP]), nearbyZone: null, carry: [], cooldownUntil: 0 },
    });
    expect(playerState.isOnFoot()).toBe(true);
    expect(playerState.motorTransition()).toBeNull();

    performInteract(); // naik
    expect(playerState.isOnFoot()).toBe(false);
    expect(playerState.motorTransition()).toBe("mounting");
    performInteract(); // diabaikan — tidak turun semula
    expect(playerState.isOnFoot()).toBe(false);
    expect(playerState.motorTransition()).toBe("mounting");

    finishMotorTransition();
    expect(playerState.motorTransition()).toBeNull();

    performInteract(); // turun (laju 0)
    expect(playerState.isOnFoot()).toBe(true);
    expect(playerState.motorTransition()).toBe("dismounting");
    performInteract(); // diabaikan — tidak naik semula
    expect(playerState.isOnFoot()).toBe(true);
    expect(playerState.motorTransition()).toBe("dismounting");

    finishMotorTransition();
    expect(playerState.motorTransition()).toBeNull();
  });
});
