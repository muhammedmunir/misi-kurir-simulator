import { expect, test } from "vitest";
import { buildScooter } from "./scooter-geometry";
import { SCOOTER_SEAT, VEHICLE_ROOT_Y } from "./scooter-layout";

test.each([false, true])("tayar motor menyentuh tanah tanpa menembusinya (petrol: %s)", (petrol) => {
  const { chassis, steering } = buildScooter("#17816d", petrol);
  try {
    for (const geometry of [chassis, steering]) {
      geometry.computeBoundingBox();
      expect(geometry.boundingBox?.min.y).toBeCloseTo(-VEHICLE_ROOT_Y, 6);
    }
  } finally {
    chassis.dispose();
    steering.dispose();
  }
});

test.each(["gen-2-matic", "e-moto-pantas", "e-moto-prestasi", "kapcai-110", "motor-150", "sport-250"])(
  "%s: pelana kelihatan di atas cat dan had segi tiga dipatuhi",
  (id) => {
    const { chassis, steering } = buildScooter("#17816d", id !== "e-moto-prestasi", 0, false, id);
    try {
      const segi = [chassis, steering].reduce((n, g) => n + (g.index?.count ?? g.attributes.position.count) / 3, 0);
      expect(segi).toBeLessThanOrEqual(6000);
      const { position, color } = chassis.attributes;
      let tertinggi = 0;
      for (let i = 0; i < position.count; i++) {
        // Kawasan pelana di tengah motor, di hadapan peti.
        if (Math.abs(position.getX(i)) > 0.14 || position.getZ(i) > -0.1 || position.getZ(i) < -0.8) continue;
        const hijau = color.getY(i) > 1.5 * color.getX(i) && color.getZ(i) > 1.5 * color.getX(i);
        if (hijau) tertinggi = Math.max(tertinggi, position.getY(i));
      }
      expect(tertinggi).toBeGreaterThan(0.7);
      expect(tertinggi).toBeLessThan(SCOOTER_SEAT.y - 0.012);
    } finally {
      chassis.dispose();
      steering.dispose();
    }
  },
);
