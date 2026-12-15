const DEG_HALF = Math.PI / 360;
const MAX_FOV = 80;
const MAX_DISTANCE = 16;
const MIN_WIDTH = 9;
const CAMERA_SPEED_PULLBACK = 2;

type ScreenBox = { left: number; right: number; top: number; bottom: number };

export function handoverAim(width: number, height: number, panel: ScreenBox | null) {
  if (!panel || width <= 0 || height <= 0) return { x: 0, y: 0 };
  const left = Math.max(0, panel.left) / width;
  const above = Math.max(0, panel.top) / height;
  const toSide = panel.right - panel.left < width * 0.7 && left >= 0.35;
  return toSide ? { x: left - 1, y: 0 } : { x: 0, y: 1 - above };
}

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
