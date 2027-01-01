import { inHand } from "@/delivery/carry";
import { type ButtonInfo, PERLU_DIBACA } from "@/lib/interact-button";
import { isProfileOpen } from "@/lib/profile-panel";
import { touchInput } from "@/lib/touch";
import { useTempat } from "@/malam/tempat";
import { ButangRadio } from "@/radio/PanelRadio";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { usePanduan } from "@/tutorial/panduan";
import { modelOf, namaKenderaan } from "@/vehicles/catalog";
import { useCharging } from "@/vehicles/charge-session";
import { useFuelStation } from "@/vehicles/fuel-stations";
import { sebut } from "@/vehicles/sebutan";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { performInteract, playerState, readActionButton } from "./3d/PlayerController";
import { bolehTukarPandangan, tukarPandangan, usePandanganPenunggang } from "./3d/player/kamera-penunggang";
import { jarakKenderaan, keKenderaan, sedangKeKenderaan } from "./3d/player/ke-kenderaan";
import { Ikon } from "./Ikon";
import {
  GambarPedal,
  type Tolakan,
  beroda4,
  labelGas,
  lukisStereng,
  stereng,
  tekananBrek,
  tolakHendal,
} from "./kawalan-pandu";

const JOYSTICK_RADIUS = 60;
const KNOB_RADIUS = 25;
/** Tempat kayu kawalan menunggu, dari tepi kiri skrin. */
const REHAT_X = 88;
/** Di bawah laju ini (m/s) kenderaan dikira berhenti, dan pedal brek menjadi undur. */
const BERHENTI = 0.3;
/** Brek hendal yang hampir memberhentikan kenderaan menahannya, supaya ia tidak terus mengundur. */
const HAMPIR_BERHENTI = 0.9;
/** Tangan dengan jari telunjuk; hujung jari berada pada (0, 0). */
const JARI =
  typeof Path2D === "undefined"
    ? (undefined as unknown as Path2D)
    : new Path2D("M-6 6a6 6 0 0 1 12 0v17l13 3q7 2 6 9l-3 14q-1 5-6 5h-15q-4 0-6-3l-12-16q-2-4 2-6 3-2 6 1l3 3z");

/** Touch controls are shown on coarse pointers, or forced with `?touch=1` for desktop testing. */
export function shouldShowTouchControls(): boolean {
  if (typeof window === "undefined") return false;
  const touch = new URLSearchParams(window.location.search).get("touch");
  if (touch !== null) return touch !== "0";
  return window.matchMedia("(pointer: coarse)").matches;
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
  /** Jarak ke kenderaan yang ditinggalkan, dibundarkan; `null` apabila sudah di sebelahnya atau terlalu jauh. */
  const [jauh, setJauh] = useState<number | null>(null);
  const [menuju, setMenuju] = useState(false);
  const [braking, setBraking] = useState(false);
  const [running, setRunning] = useState(false);
  const runPointer = useRef<number | null>(null);
  /** Pedal yang sedang dipijak semasa memandu. */
  const pedal = useRef({ gas: false, undur: false, brek: false });
  const [gas, setGas] = useState(false);
  /** Hendal yang ditolak atau ditarik; pedal di kanan masih boleh digunakan bersamanya. */
  const tolakan = useRef<Tolakan>(null);
  const [hendal, setHendal] = useState<Tolakan>(null);
  const [berhenti, setBerhenti] = useState(true);
  const runKey = useRef<string | null>(null);
  const fuelOpen = useFuelStation((s) => s.station !== null);
  const chargeOpen = useCharging((s) => s.station !== null);
  const deliveryPaused = useDeliveryStore(
    (s) => !!(s.session.panelOpen || s.session.handover || s.session.summary || s.handoverPreview),
  );

  const carrying = useDeliveryStore((s) => inHand(s.session).length > 0);
  const tempatBuka = useTempat((s) => s.buka !== null);
  const paused = deliveryPaused || fuelOpen || chargeOpen || tempatBuka;

  /** Di belakang panel tiada kayu kawalan untuk ditunjukkan. */
  const rehat = useRef(false);
  rehat.current = paused;

  const stopRun = useCallback(() => {
    runPointer.current = null;
    runKey.current = null;
    touchInput.sprint = false;
    setRunning(false);
  }, []);

  useLayoutEffect(() => {
    if (!onFoot || paused || carrying) stopRun();
  }, [onFoot, paused, carrying, stopRun]);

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
    const tugas = panel.querySelector(".hud-bottom__task");

    // Panel bertambah tinggi apabila arahan atau maklumat misi membalut.
    const update = () => {
      overlay.style.setProperty("--hud-bottom-height", `${panel.getBoundingClientRect().height}px`);
      if (tugas) overlay.style.setProperty("--hud-task-height", `${tugas.getBoundingClientRect().height}px`);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(panel, { box: "border-box" });
    if (tugas) observer.observe(tugas, { box: "border-box" });
    return () => observer.disconnect();
  }, []);

  /** Tolakan semasa pada kayu kawalan, atau stereng dan pedal, dihantar kepada simulasi. */
  const hantarKayu = useCallback(() => {
    const base = baseRef.current;
    const knob = knobRef.current;
    if (!playerState.isOnFoot()) {
      const { gas, undur } = pedal.current;
      const belok = base && knob ? stereng(knob.x - base.x) : 0;
      const maju = gas || (tolakan.current === "gas" && !pedal.current.brek);
      // Brek pada hendal beransur-ansur; pedal brek menahan roda sepenuhnya.
      const tarik = tolakan.current === "brek" && !undur && !pedal.current.brek && !gas;
      const laju = tarik && Math.abs(playerState.getSpeed()) > HAMPIR_BERHENTI;
      if (tolakan.current === "brek" && !undur) touchInput.brake = pedal.current.brek || (tarik && !laju);
      touchInput.joystick.forward = maju ? 1 : undur ? -1 : laju && base && knob ? -tekananBrek(knob.y - base.y) : 0;
      touchInput.joystick.right = belok;
      touchInput.joystick.active = maju || undur || laju || belok !== 0;
      touchInput.joystick.santai = maju && !gas;
      return;
    }
    if (!base || !knob) return;
    const jx = (knob.x - base.x) / JOYSTICK_RADIUS;
    const jy = (knob.y - base.y) / JOYSTICK_RADIUS;
    touchInput.joystick.forward = -jy;
    touchInput.joystick.right = jx;
    touchInput.joystick.active = Math.abs(jx) > 0.1 || Math.abs(jy) > 0.1;
  }, []);

  // Poll game state at ~10 Hz; React only re-renders when the result changes.
  useEffect(() => {
    const id = window.setInterval(() => {
      const next = readActionButton();
      setAction((prev) => (prev.label === next.label && prev.enabled === next.enabled ? prev : next));
      setOnFoot(playerState.isOnFoot());
      const d = jarakKenderaan();
      setJauh(d === null ? null : Math.round(d));
      setMenuju(sedangKeKenderaan());
      setBerhenti(Math.abs(playerState.getSpeed()) < BERHENTI);
      // Kiraan mula lumba, peta dan panel mengosongkan kayu kawalan; jari yang masih menahannya tidak menghantar gerakan baharu.
      if (!isProfileOpen()) hantarKayu();
      if (isProfileOpen() || (!touchInput.sprint && (runPointer.current !== null || runKey.current !== null))) {
        stopRun();
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [stopRun, hantarKayu]);

  /** Semua pedal dilepaskan. */
  const lepasPedal = useCallback(() => {
    pedal.current = { gas: false, undur: false, brek: false };
    tolakan.current = null;
    setHendal(null);
    touchInput.brake = false;
    setBraking(false);
    setGas(false);
    if (!playerState.isOnFoot()) hantarKayu();
  }, [hantarKayu]);

  // Pedal tidak boleh tersangkut selepas turun, atau apabila tetingkap hilang fokus.
  useEffect(() => {
    if (onFoot) lepasPedal();
    window.addEventListener("blur", lepasPedal);
    return () => window.removeEventListener("blur", lepasPedal);
  }, [onFoot, lepasPedal]);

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
    /** Pusingan yang dilukis; mengejar ibu jari dan kembali ke tengah dengan lembut. */
    let pusing = 0;
    const bulat = (x: number, y: number, jejari: number, isi: string, tepi?: string) => {
      ctx.beginPath();
      ctx.arc(x, y, jejari, 0, Math.PI * 2);
      ctx.fillStyle = isi;
      ctx.fill();
      if (!tepi) return;
      ctx.strokeStyle = tepi;
      ctx.stroke();
    };
    const draw = () => {
      raf = requestAnimationFrame(draw);
      ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
      if (rehat.current) return;
      const base = baseRef.current;
      const knob = knobRef.current;
      if (!playerState.isOnFoot()) {
        pusing += ((base && knob ? stereng(knob.x - base.x) : 0) - pusing) * 0.3;
        ctx.save();
        ctx.translate(REHAT_X, canvas.clientHeight - JOYSTICK_RADIUS - 4);
        // Tutorial: anak panah atas berkelip sehingga hendal ditolak.
        const ajak = !!usePanduan.getState().langkah?.kayu && performance.now() % 1000 < 600;
        lukisStereng(
          ctx,
          namaKenderaan(useGameStateStore.getState().activeVehicleId),
          pusing,
          !!base,
          tolakan.current ?? (ajak ? "gas" : null),
        );
        ctx.restore();
        return;
      }
      if (base && knob) {
        ctx.lineWidth = 2;
        // Jari yang bermula dekat tepi kanvas: lukisan dianjak supaya tidak terpotong, tolakannya tidak berubah.
        const anjak = (b: number, k: number, had: number) => {
          const mula = Math.min(b - JOYSTICK_RADIUS, k - KNOB_RADIUS) - 1;
          const akhir = Math.max(b + JOYSTICK_RADIUS, k + KNOB_RADIUS) + 1;
          return mula < 0 ? -mula : Math.min(0, had - akhir);
        };
        const ax = anjak(base.x, knob.x, canvas.clientWidth);
        const ay = anjak(base.y, knob.y, canvas.clientHeight);
        bulat(base.x + ax, base.y + ay, JOYSTICK_RADIUS, "rgba(255, 255, 255, 0.08)", "rgba(255, 255, 255, 0.35)");
        bulat(knob.x + ax, knob.y + ay, KNOB_RADIUS, "#ffc21a");
        return;
      }
      // Tidak disentuh: kayu kawalan kekal kelihatan di tempat ibu jari kiri.
      const y = canvas.clientHeight - JOYSTICK_RADIUS - 4;
      ctx.lineWidth = 2;
      bulat(REHAT_X, y, JOYSTICK_RADIUS, "rgba(11, 14, 16, 0.28)", "rgba(255, 255, 255, 0.55)");
      ctx.fillStyle = "rgba(255, 255, 255, 0.7)";
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.translate(REHAT_X, y);
        ctx.rotate((i * Math.PI) / 2);
        ctx.beginPath();
        ctx.moveTo(0, -JOYSTICK_RADIUS + 7);
        ctx.lineTo(7, -JOYSTICK_RADIUS + 16);
        ctx.lineTo(-7, -JOYSTICK_RADIUS + 16);
        ctx.fill();
        ctx.restore();
      }
      if (!usePanduan.getState().langkah?.kayu) {
        bulat(REHAT_X, y, KNOB_RADIUS, "rgba(255, 255, 255, 0.45)", "rgba(11, 14, 16, 0.4)");
        return;
      }
      // Tutorial: jari menolak kayu ke atas, menahan, kemudian melepaskannya.
      const t = (performance.now() / 1900) % 1;
      const tolak = t < 0.3 ? 1 - (1 - t / 0.3) ** 3 : t < 0.75 ? 1 : 1 - (t - 0.75) / 0.25;
      const ky = y - tolak * (JOYSTICK_RADIUS - 18);
      bulat(REHAT_X, ky, KNOB_RADIUS + 5 * tolak, "rgba(255, 194, 26, 0.35)");
      bulat(REHAT_X, ky, KNOB_RADIUS, "#ffc21a");
      ctx.save();
      ctx.translate(REHAT_X, ky - 4);
      ctx.rotate(-0.22);
      ctx.fillStyle = "#fff";
      ctx.strokeStyle = "#151515";
      ctx.lineWidth = 2.5;
      ctx.lineJoin = "round";
      ctx.fill(JARI);
      ctx.stroke(JARI);
      ctx.restore();
    };
    raf = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, []);

  const tolakKe = (baharu: Tolakan) => {
    const lama = tolakan.current;
    if (baharu === lama) return;
    tolakan.current = baharu;
    setHendal(baharu);
    if (baharu === "brek") {
      pedal.current.undur = Math.abs(playerState.getSpeed()) < BERHENTI;
      setBraking(true);
    } else if (lama === "brek") {
      pedal.current.undur = false;
      touchInput.brake = pedal.current.brek;
      setBraking(pedal.current.brek);
    }
  };

  const localPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const onStickDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (pointerIdRef.current !== null) return;
    pointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = localPos(e);
    baseRef.current = { ...p };
    knobRef.current = p;
  };

  const onStickMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const base = baseRef.current;
    if (e.pointerId !== pointerIdRef.current || !base) return;
    const p = localPos(e);
    let dx = p.x - base.x;
    let dy = p.y - base.y;
    if (!playerState.isOnFoot()) {
      // Stereng dan minyak diukur berasingan, dan titik mula mengikut ibu jari yang meleret jauh. Dengan itu menolak ke
      // hadapan tidak melemahkan stereng, dan membalas ke arah lain terus berkesan.
      dx = Math.max(-JOYSTICK_RADIUS, Math.min(JOYSTICK_RADIUS, dx));
      dy = Math.max(-JOYSTICK_RADIUS, Math.min(JOYSTICK_RADIUS, dy));
      base.x = p.x - dx;
      base.y = p.y - dy;
    } else if (Math.hypot(dx, dy) > JOYSTICK_RADIUS) {
      const skala = JOYSTICK_RADIUS / Math.hypot(dx, dy);
      dx *= skala;
      dy *= skala;
    }
    knobRef.current = { x: base.x + dx, y: base.y + dy };
    if (!playerState.isOnFoot() && !beroda4(namaKenderaan(useGameStateStore.getState().activeVehicleId)))
      tolakKe(tolakHendal(dx, dy, tolakan.current));
    hantarKayu();
  };

  const onStickUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerId !== pointerIdRef.current) return;
    pointerIdRef.current = null;
    baseRef.current = null;
    knobRef.current = null;
    touchInput.joystick.forward = 0;
    touchInput.joystick.right = 0;
    touchInput.joystick.active = false;
    tolakKe(null);
    if (!playerState.isOnFoot()) hantarKayu();
  };

  // Naik/turun motor bermula semasa ditekan; panel dibuka selepas ketikan selesai.
  const motorAction = /^(NAIK|TURUN) (MOTOR|BASIKAL|KERETA)$|^(MASUK|KELUAR) KERETA$/.test(action.label);
  const pressedMotor = useRef(false);
  /** Jari kedua (jari pertama pada kayu bedik): pelayar tidak menghantar `click` untuknya. */
  const jariKedua = useRef<number | null>(null);

  // Label asal tetap menyebut motor; papan kekunci sudah melihat nama kenderaan sebenar melalui HUD.
  const kenderaan = useGameStateStore((s) => namaKenderaan(s.activeVehicleId));
  const label = action.label.replace(/^(LETAK DALAM|AMBIL DI) MOTOR$/, `$1 ${sebut(kenderaan).toUpperCase()}`);

  const ajak = usePanduan((s) => s.langkah?.tekan === "tindakan");
  // Abang Din sedang menunjuk ke tempat lain: butang naik dan turun kekal boleh ditekan, tetapi tidak memanggil.
  const tenang =
    usePanduan((s) => !!s.langkah && s.langkah.tekan !== "tindakan") &&
    /^(NAIK|MASUK|TURUN|KELUAR) /.test(action.label);
  const dariMata = usePandanganPenunggang((s) => s.pilih);

  const ajakGas = usePanduan((s) => !!s.langkah?.kayu);
  const jenis = useGameStateStore((s) => namaKenderaan(s.activeVehicleId));
  const elektrik = useGameStateStore((s) => modelOf(s.activeVehicleId ?? "")?.energy === "elektrik");

  const setBrake = (on: boolean) => {
    // Pijakan baharu semasa kenderaan sudah berhenti mengundurkannya; brek yang masih ditahan tidak.
    const undur = on && Math.abs(playerState.getSpeed()) < BERHENTI;
    pedal.current.undur = undur;
    pedal.current.brek = on;
    touchInput.brake = on && !undur;
    setBraking(on);
    hantarKayu();
  };
  const pijakGas = (on: boolean) => {
    pedal.current.gas = on;
    setGas(on);
    hantarKayu();
  };
  /** Tahan untuk memijak; jari yang meleret keluar masih memegang pedal. */
  const tahan = (set: (on: boolean) => void) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      set(true);
    },
    onPointerUp: () => set(false),
    onPointerCancel: () => set(false),
  });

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
      <div className="touch-buttons" data-pandu={!onFoot || undefined}>
        <button
          type="button"
          className="touch-btn touch-btn--action"
          disabled={!action.enabled}
          data-sembunyi={!(action.enabled || PERLU_DIBACA.has(action.label)) || undefined}
          data-ajak={(ajak && action.enabled) || undefined}
          data-tenang={tenang || undefined}
          onPointerDown={(e) => {
            pressedMotor.current = motorAction && e.button === 0;
            jariKedua.current = !pressedMotor.current && !e.isPrimary ? e.pointerId : null;
            if (!pressedMotor.current) return;
            e.preventDefault();
            performInteract();
          }}
          onPointerUp={(e) => {
            if (jariKedua.current !== e.pointerId) return;
            jariKedua.current = null;
            const r = e.currentTarget.getBoundingClientRect();
            if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
            // Jika pelayar tetap menghantar `click`, ia tidak dikira dua kali.
            pressedMotor.current = true;
            performInteract();
          }}
          onPointerCancel={() => {
            jariKedua.current = null;
          }}
          onClick={(e) => {
            if (e.detail === 0 || !pressedMotor.current) performInteract();
            pressedMotor.current = false;
          }}
        >
          {label}
        </button>
        {onFoot && !paused && (
          <button
            type="button"
            className="touch-btn touch-btn--run"
            disabled={carrying}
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
            <Ikon nama="lari" saiz={26} />
            Lari
          </button>
        )}
        {onFoot && !paused && jauh !== null && (
          <button
            type="button"
            className="touch-btn touch-btn--kenderaan"
            aria-label={`Pergi ke ${sebut(kenderaan)}`}
            aria-pressed={menuju}
            onClick={keKenderaan}
          >
            <Ikon nama={kenderaan} saiz={26} />
            <span>{jauh} m</span>
          </button>
        )}
        {!onFoot && <ButangRadio sentuh />}
        {!onFoot && (
          <button
            type="button"
            className="touch-btn touch-btn--pandangan"
            aria-label="Pandangan penunggang"
            aria-pressed={dariMata}
            onClick={() => bolehTukarPandangan() && tukarPandangan()}
          >
            <Ikon nama="mata" saiz={24} />
          </button>
        )}
        {!onFoot && (
          <button type="button" className="touch-btn pedal touch-btn--brake" data-active={braking} {...tahan(setBrake)}>
            <GambarPedal jenis={jenis} pedal="brek" />
            <span>{berhenti && !(braking && !pedal.current.undur) ? "UNDUR" : "BREK"}</span>
          </button>
        )}
        {!onFoot && (
          <button
            type="button"
            className="touch-btn pedal touch-btn--gas"
            data-active={gas || (hendal === "gas" && jenis === "basikal")}
            data-ajak={ajakGas || undefined}
            {...tahan(pijakGas)}
          >
            <GambarPedal jenis={jenis} pedal="gas" />
            <span>{labelGas(jenis, elektrik)}</span>
          </button>
        )}
      </div>
    </div>
  );
}
