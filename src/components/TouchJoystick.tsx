import { type ButtonInfo, getActionButton, getInteractButtonInfo } from "@/lib/interact-button";
import { isProfileOpen } from "@/lib/profile-panel";
import { touchInput } from "@/lib/touch";
import { useDeliveryStore } from "@/store/delivery";
import { stationWithin, useFuelStation } from "@/vehicles/fuel-stations";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { motorContext, performInteract, playerState } from "./3d/PlayerController";

const JOYSTICK_RADIUS = 60;
const KNOB_RADIUS = 25;

/** Touch controls are shown on coarse pointers, or forced with `?touch=1` for desktop testing. */
export function shouldShowTouchControls(): boolean {
  if (typeof window === "undefined") return false;
  if (new URLSearchParams(window.location.search).has("touch")) return true;
  return window.matchMedia("(pointer: coarse)").matches;
}

function readActionButton(): ButtonInfo {
  const session = useDeliveryStore.getState().session;
  if (
    playerState.isOnFoot() &&
    !playerState.motorTransition() &&
    !session.handover &&
    !session.summary &&
    stationWithin(playerState.getPosition(), 3)
  ) {
    return { label: "ISI MINYAK / CAS", enabled: true };
  }
  const delivery = getInteractButtonInfo(session, Date.now());
  return getActionButton(delivery, motorContext());
}

export function TouchJoystick() {
  const [visible] = useState(shouldShowTouchControls);
  if (!visible) return null;
  return <TouchControls />;
}

function TouchControls() {
  const overlayRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pointerIdRef = useRef<number | null>(null);
  const baseRef = useRef<{ x: number; y: number } | null>(null);
  const knobRef = useRef<{ x: number; y: number } | null>(null);

  const [action, setAction] = useState<ButtonInfo>(readActionButton);
  const [onFoot, setOnFoot] = useState(true);
  const [braking, setBraking] = useState(false);
  const [running, setRunning] = useState(false);
  const runPointer = useRef<number | null>(null);
  const runKey = useRef<string | null>(null);
  const fuelOpen = useFuelStation((s) => s.station !== null);
  const deliveryPaused = useDeliveryStore((s) => !!(s.session.panelOpen || s.session.handover || s.handoverPreview));

  const paused = deliveryPaused || fuelOpen;

  const stopRun = useCallback(() => {
    runPointer.current = null;
    runKey.current = null;
    touchInput.sprint = false;
    setRunning(false);
  }, []);

  useEffect(() => {
    if (!onFoot || paused) stopRun();
  }, [onFoot, paused, stopRun]);

  useEffect(() => {
    window.addEventListener("blur", stopRun);
    document.addEventListener("visibilitychange", stopRun);
    return () => {
      window.removeEventListener("blur", stopRun);
      document.removeEventListener("visibilitychange", stopRun);
      touchInput.sprint = false;
    };
  }, [stopRun]);

  useLayoutEffect(() => {
    const overlay = overlayRef.current;
    const panel = document.querySelector(".hud-bottom");
    if (!overlay || !panel) return;

    // Panel bertambah tinggi apabila arahan atau maklumat misi membalut.
    const update = () => {
      overlay.style.setProperty("--hud-bottom-height", `${panel.getBoundingClientRect().height}px`);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(panel, { box: "border-box" });
    return () => observer.disconnect();
  }, []);

  // Poll game state at ~10 Hz; React only re-renders when the result changes.
  useEffect(() => {
    const id = window.setInterval(() => {
      const next = readActionButton();
      setAction((prev) => (prev.label === next.label && prev.enabled === next.enabled ? prev : next));
      setOnFoot(playerState.isOnFoot());
      if (isProfileOpen() || (!touchInput.sprint && (runPointer.current !== null || runKey.current !== null))) {
        stopRun();
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [stopRun]);

  // Release the brake when leaving the motor so it never sticks on.
  useEffect(() => {
    if (onFoot) {
      touchInput.brake = false;
      setBraking(false);
    }
  }, [onFoot]);

  // Joystick: canvas sized in CSS px × devicePixelRatio, drawn every frame.
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    let raf = 0;
    const draw = () => {
      ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
      const base = baseRef.current;
      const knob = knobRef.current;
      if (base && knob) {
        ctx.beginPath();
        ctx.arc(base.x, base.y, JOYSTICK_RADIUS, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
        ctx.fill();
        ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(knob.x, knob.y, KNOB_RADIUS, 0, Math.PI * 2);
        ctx.fillStyle = "#f59e0b";
        ctx.fill();
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, []);

  const localPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const onStickDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (pointerIdRef.current !== null) return;
    pointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = localPos(e);
    baseRef.current = p;
    knobRef.current = p;
  };

  const onStickMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const base = baseRef.current;
    if (e.pointerId !== pointerIdRef.current || !base) return;
    const p = localPos(e);
    let dx = p.x - base.x;
    let dy = p.y - base.y;
    const dist = Math.hypot(dx, dy);
    if (dist > JOYSTICK_RADIUS) {
      dx = (dx / dist) * JOYSTICK_RADIUS;
      dy = (dy / dist) * JOYSTICK_RADIUS;
    }
    knobRef.current = { x: base.x + dx, y: base.y + dy };
    const jx = dx / JOYSTICK_RADIUS;
    const jy = dy / JOYSTICK_RADIUS;
    touchInput.joystick.forward = -jy;
    touchInput.joystick.right = jx;
    touchInput.joystick.active = Math.abs(jx) > 0.1 || Math.abs(jy) > 0.1;
  };

  const onStickUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerId !== pointerIdRef.current) return;
    pointerIdRef.current = null;
    baseRef.current = null;
    knobRef.current = null;
    touchInput.joystick.forward = 0;
    touchInput.joystick.right = 0;
    touchInput.joystick.active = false;
  };

  // Naik/turun motor bermula semasa ditekan; panel dibuka selepas ketikan selesai.
  const motorAction = /^(NAIK|TURUN) (MOTOR|BASIKAL)$/.test(action.label);
  const pressedMotor = useRef(false);

  const setBrake = (on: boolean) => {
    touchInput.brake = on;
    setBraking(on);
  };

  return (
    <div className="touch-controls" ref={overlayRef}>
      <canvas
        ref={canvasRef}
        className="touch-stick"
        onPointerDown={onStickDown}
        onPointerMove={onStickMove}
        onPointerUp={onStickUp}
        onPointerCancel={onStickUp}
      />
      <div className="touch-buttons">
        <button
          type="button"
          className="touch-btn touch-btn--action"
          disabled={!action.enabled}
          onPointerDown={(e) => {
            pressedMotor.current = motorAction && e.button === 0 && e.isPrimary;
            if (!pressedMotor.current) return;
            e.preventDefault();
            performInteract();
          }}
          onClick={(e) => {
            if (e.detail === 0 || !pressedMotor.current) performInteract();
            pressedMotor.current = false;
          }}
        >
          {action.label}
        </button>
        {onFoot && !paused && (
          <button
            type="button"
            className="touch-btn touch-btn--run"
            data-active={running}
            onBlur={stopRun}
            onPointerDown={(e) => {
              if (e.button !== 0 || runPointer.current !== null || runKey.current !== null) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              runPointer.current = e.pointerId;
              touchInput.sprint = true;
              setRunning(true);
            }}
            onPointerUp={(e) => {
              if (runPointer.current === e.pointerId) stopRun();
            }}
            onPointerCancel={(e) => {
              if (runPointer.current === e.pointerId) stopRun();
            }}
            onLostPointerCapture={(e) => {
              if (runPointer.current === e.pointerId) stopRun();
            }}
            onKeyDown={(e) => {
              if (e.code !== "Space" && e.code !== "Enter") return;
              e.preventDefault();
              if (e.repeat || runPointer.current !== null || runKey.current !== null) return;
              runKey.current = e.code;
              touchInput.sprint = true;
              setRunning(true);
            }}
            onKeyUp={(e) => {
              if (runKey.current !== e.code) return;
              e.preventDefault();
              stopRun();
            }}
          >
            Lari
          </button>
        )}
        <button
          type="button"
          className="touch-btn touch-btn--brake"
          data-active={braking}
          disabled={onFoot}
          onPointerDown={(e) => {
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            setBrake(true);
          }}
          onPointerUp={() => setBrake(false)}
          onPointerCancel={() => setBrake(false)}
        >
          BREK
        </button>
      </div>
    </div>
  );
}
