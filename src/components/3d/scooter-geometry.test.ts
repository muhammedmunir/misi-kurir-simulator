import { expect, test } from "vitest";
import { buildScooter } from "./scooter-geometry";
import { VEHICLE_ROOT_Y } from "./scooter-layout";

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
