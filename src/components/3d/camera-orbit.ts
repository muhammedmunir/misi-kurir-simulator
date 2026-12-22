/**
 * Pusingan kamera oleh pemain (Pelan R2): seret pada kanvas, roda tetikus atau cubit untuk zum.
 * Pendengar dipasang pada kanvas sahaja, jadi butang, joystick dan panel di atasnya tidak memusingkan kamera.
 */
const TURN_PER_PIXEL = 0.0052;
const PITCH_PER_PIXEL = 0.0034;
/** Gerakan di bawah had ini masih dikira klik (px). */
const CLICK_SLOP = 4;
const RETURN_AFTER = 1.4;
const RETURN_RATE = 1.9;
export const ZOOM_RANGE = [0.6, 1.8] as const;
const PITCH_RANGE = [-0.42, 0.95] as const;

const clamp = (v: number, [lo, hi]: readonly [number, number]) => Math.min(hi, Math.max(lo, v));

export const cameraOrbit = { yaw: 0, pitch: 0, zoom: 1, idle: Number.POSITIVE_INFINITY, turn: 0 };

export function resetCameraOrbit(): void {
  Object.assign(cameraOrbit, { yaw: 0, pitch: 0, zoom: 1, idle: Number.POSITIVE_INFINITY, turn: 0 });
}

export type OrbitMode = "kaki" | "pandu" | "kunci";

/**
 * Satu bingkai. Berjalan kaki: pusingan dipulangkan untuk ditambah pada arah pandangan. Memandu: pusingan
 * menjadi anjakan sementara yang kembali ke belakang kenderaan selepas 1.4 s tanpa seretan.
 */
export function stepCameraOrbit(dt: number, mode: OrbitMode, speed = 0): number {
  const o = cameraOrbit;
  o.idle += dt;
  const turn = o.turn;
  o.turn = 0;
  if (mode === "pandu") {
    o.yaw = Math.atan2(Math.sin(o.yaw + turn), Math.cos(o.yaw + turn));
    if (o.idle > RETURN_AFTER && Math.abs(speed) > 1) {
      const keep = Math.exp(-RETURN_RATE * dt);
      o.yaw *= keep;
      o.pitch *= keep;
    }
    return 0;
  }
  o.yaw *= Math.exp(-6 * dt);
  if (mode === "kunci") {
    o.pitch *= Math.exp(-6 * dt);
    return 0;
  }
  return turn;
}

export function bindCameraOrbit(canvas: HTMLElement): () => void {
  const pointers = new Map<number, { x: number; y: number; moved: boolean }>();
  let pinch = 0;
  const gap = () => {
    const [a, b] = [...pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };

  const down = (e: PointerEvent) => {
    if (e.pointerType === "mouse" && e.button === 1) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, moved: false });
    pinch = pointers.size === 2 ? gap() : 0;
  };
  const move = (e: PointerEvent) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    if (!p.moved && Math.hypot(dx, dy) < CLICK_SLOP) return;
    p.moved = true;
    p.x = e.clientX;
    p.y = e.clientY;
    cameraOrbit.idle = 0;
    if (pointers.size === 2) {
      const now = gap();
      if (pinch > 0 && now > 0) cameraOrbit.zoom = clamp((cameraOrbit.zoom * pinch) / now, ZOOM_RANGE);
      pinch = now;
      return;
    }
    cameraOrbit.turn -= dx * TURN_PER_PIXEL;
    cameraOrbit.pitch = clamp(cameraOrbit.pitch + dy * PITCH_PER_PIXEL, PITCH_RANGE);
  };
  const up = (e: PointerEvent) => {
    pointers.delete(e.pointerId);
    pinch = 0;
  };
  const wheel = (e: WheelEvent) => {
    e.preventDefault();
    cameraOrbit.zoom = clamp(cameraOrbit.zoom * Math.exp(Math.sign(e.deltaY) * 0.09), ZOOM_RANGE);
  };
  const menu = (e: Event) => e.preventDefault();

  const touchAction = canvas.style.touchAction;
  canvas.style.touchAction = "none";
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("wheel", wheel, { passive: false });
  canvas.addEventListener("contextmenu", menu);
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", up);
  return () => {
    canvas.style.touchAction = touchAction;
    canvas.removeEventListener("pointerdown", down);
    canvas.removeEventListener("wheel", wheel);
    canvas.removeEventListener("contextmenu", menu);
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    window.removeEventListener("pointercancel", up);
    resetCameraOrbit();
  };
}

/** Terapkan pusingan, dongakan dan zum pada kedudukan kamera di sekeliling mata sasaran. */
export function orbitCamera(
  eye: { x: number; y: number; z: number },
  cam: { x: number; y: number; z: number },
  orbit: { yaw: number; pitch: number; zoom: number } = cameraOrbit,
): { x: number; y: number; z: number } {
  if (orbit.yaw === 0 && orbit.pitch === 0 && orbit.zoom === 1) return { x: cam.x, y: cam.y, z: cam.z };
  const dx = cam.x - eye.x;
  const dy = cam.y - eye.y;
  const dz = cam.z - eye.z;
  const flat = Math.hypot(dx, dz);
  const reach = Math.hypot(flat, dy) * orbit.zoom;
  const rise = clamp(Math.atan2(dy, flat) + orbit.pitch, [-0.06, 1.36]);
  const angle = Math.atan2(dx, dz) + orbit.yaw;
  return {
    x: eye.x + Math.sin(angle) * Math.cos(rise) * reach,
    y: Math.max(0.45, eye.y + Math.sin(rise) * reach),
    z: eye.z + Math.cos(angle) * Math.cos(rise) * reach,
  };
}
