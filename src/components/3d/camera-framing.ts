const DEG_HALF = Math.PI / 360;
const MAX_FOV = 80;
const MAX_DISTANCE = 16;
const MIN_WIDTH = 9;
const CAMERA_SPEED_PULLBACK = 2;

export function vehicleFollow(base: number, speed: number, maxSpeed: number, trackRate: number) {
  return {
    distance: base + CAMERA_SPEED_PULLBACK * Math.min(speed / maxSpeed, 1),
    lead: speed / trackRate,
  };
}

export function followFraming(aspect: number, distance: number, rise: number, fov: number) {
  if (aspect >= 1 || aspect <= 0) return { distance, fov };
  // Margin semasa redaman tidak diperlukan apabila bingkai menghampiri landskap.
  const width = MIN_WIDTH + 0.6 * Math.min(1, (1 - aspect) / 0.2);
  const limit = Math.sqrt(Math.max(0, MAX_DISTANCE ** 2 - rise ** 2));
  const base = Math.min(distance, limit);
  const neededFov = (d: number) => Math.atan(width / (2 * Math.hypot(d, rise) * aspect)) / DEG_HALF;
  const widest = Math.min(MAX_FOV, Math.max(fov, neededFov(base)));
  const needed = width / (2 * Math.tan(widest * DEG_HALF) * aspect);
  return {
    distance: Math.min(limit, Math.max(base, Math.sqrt(Math.max(0, needed ** 2 - rise ** 2)))),
    fov: widest,
  };
}
