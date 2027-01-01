import { useBisu } from "@/lib/portal";
import { radioBerbunyi } from "@/radio/radio";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { createEngineSound } from "./engine-sound";
import { createKampung } from "./kampung";
import { createRainSound } from "./rain-sound";

function mix(ctx: AudioContext) {
  const bus = (parent: AudioNode) => {
    const gain = ctx.createGain();
    gain.connect(parent);
    return gain;
  };
  const master = bus(ctx.destination);
  const music = bus(master);
  const effects = bus(master);
  const ambient = bus(effects);
  const engine = createEngineSound(ctx, effects);
  const rain = createRainSound(ctx, ambient);
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  const city = ctx.createBufferSource();
  city.buffer = buffer;
  city.loop = true;
  const traffic = ctx.createBiquadFilter();
  traffic.type = "lowpass";
  const street = bus(ambient);
  street.gain.value = 0;
  city.connect(traffic).connect(street);
  city.start();
  const kampung = createKampung(ctx, ambient, buffer);
  function volume() {
    const { settings: s } = useGameStateStore.getState();
    const now = ctx.currentTime;
    const hidup = s.soundEnabled && !useBisu.getState().bisu;
    master.gain.setTargetAtTime(hidup ? (s.masterVolume ?? 0.8) : 0, now, 0.015);
    music.gain.setTargetAtTime(s.musicVolume, now, 0.015);
    effects.gain.setTargetAtTime(s.sfxVolume, now, 0.015);
    ambient.gain.setTargetAtTime(s.ambientVolume, now, 0.015);
  }
  master.gain.value = 0;
  volume();
  // Serangan pendek dan susutan eksponen untuk mengelak klik pada hujung nota.
  function note(hz: number, length: number, level: number, delay = 0, parent = effects, end = hz) {
    if (document.hidden) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(hz, start);
    osc.frequency.exponentialRampToValueAtTime(end, start + length);
    const gain = bus(parent);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(level, start + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    osc.connect(gain);
    osc.start(start);
    osc.stop(start + length);
  }
  function rustle(hz: number, level: number, length: number) {
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = hz;
    const gain = bus(effects);
    gain.gain.value = level;
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + length);
    source.connect(filter).connect(gain);
    source.start(0, Math.random());
    source.stop(ctx.currentTime + length);
  }
  let nextStep = 0;
  let nextBird = 0;
  let nextNote = 0;
  let beat = 0;
  let cycling = false;
  const tune = [196, 293.66, 369.99, 329.63, 246.94, 293.66, 220, 164.81];
  function update(
    mode: "foot" | "cycle" | "car" | "electric" | "motor",
    speed: number,
    ratio: number,
    throttle: number,
    night: boolean,
    wet: boolean,
    { grass = false, sheltered = false, x = 0, z = 0, minit = 720 } = {},
  ) {
    const t = ctx.currentTime;
    engine.update(mode === "car" || mode === "electric" || mode === "motor", ratio, throttle, mode);
    rain.update(wet, sheltered);
    kampung.update({ x, z, minit, hujan: wet });
    traffic.frequency.setTargetAtTime(night ? 180 : 470, t, 0.35);
    street.gain.setTargetAtTime(night ? 0.09 : 0.16, t, 0.3);
    if (t > nextBird) {
      if (night) {
        for (let i = 0; i < 4; i++) note(3900, 0.06, 0.016, i * 0.095, ambient, 4100);
      } else {
        note(1750, 0.17, 0.024, 0, ambient, 2810);
        note(2330, 0.18, 0.018, 0.19, ambient, 1580);
      }
      nextBird = t + (night ? 3.3 : 7.7);
    }
    if (t > nextNote && !radioBerbunyi()) {
      note(tune[beat++ % tune.length], 1.6, 0.023, 0, music);
      nextNote = t + 1.2;
    }
    if (mode === "cycle" && !cycling) {
      note(1260, 0.52, 0.08);
      note(1890, 0.36, 0.04, 0.09);
    }
    cycling = mode === "cycle";
    if (t > nextStep && speed > 0.18) {
      if (cycling) {
        rustle(4100, 0.065, 0.045);
        note(1860, 0.035, 0.018);
        nextStep = t + Math.max(0.05, 0.44 / speed);
      } else if (mode === "foot") {
        if (grass) {
          rustle(1500, 0.13, 0.17);
          note(96, 0.09, 0.035, 0, effects, 55);
        } else {
          rustle(620, 0.24, 0.116);
          note(132, 0.1, 0.084, 0, effects, 62);
        }
        // Tapak basah: bunyi air yang pendek selepas setiap langkah.
        if (wet && !sheltered) rustle(3300, 0.1, 0.13);
        nextStep = t + Math.max(0.19, 0.81 / speed);
      }
    }
  }
  function stopWorld() {
    engine.update(false, 0, 0, "foot");
    rain.update(false);
    kampung.senyap();
    street.gain.setTargetAtTime(0, ctx.currentTime, 0.04);
    cycling = false;
  }
  return { ctx, volume, note, rustle, update, stopWorld };
}

let sound: ReturnType<typeof mix> | undefined;
export function worldAudio() {
  return sound;
}

/** Telefon kurier berdering dua kali. */
export function deringTelefon() {
  for (const mula of [0, 1.1]) for (let i = 0; i < 8; i++) sound?.note(i % 2 ? 660 : 880, 0.07, 0.05, mula + i * 0.075);
}

/** Pengimbas di meja isihan membaca parsel yang dipulangkan. */
export function bipPengimbas() {
  sound?.note(2050, 0.11, 0.07);
}

/** Sepana roda gegas: klik pendek semasa ditarik, kemudian satu ketukan logam. */
export function bunyiSepana() {
  for (let i = 0; i < 5; i++) sound?.note(2300 + i * 90, 0.022, 0.03, i * 0.07);
  sound?.note(1480, 0.12, 0.028, 0.4, undefined, 1320);
}

/** Pam mengalir: desis air dan dengung motor, dipanggil semula setiap `SELA_ALIR` saat. */
export const SELA_ALIR = 0.28;
export function bunyiAlir() {
  sound?.rustle(820, 0.07, SELA_ALIR + 0.16);
  sound?.note(118, SELA_ALIR + 0.1, 0.03);
}
/** Kabel cas disambung atau bateri masuk ke slot. */
export function bunyiKlik() {
  sound?.rustle(2600, 0.11, 0.05);
  sound?.note(430, 0.06, 0.06, 0.02, undefined, 260);
}

const diimbas = (senarai: readonly { status: string }[]) =>
  senarai.filter((p) => p.status === "ready_to_dispatch").length;

const GERAK_ISYARAT = ["pointerdown", "pointerup", "keydown", "click"] as const;

export function listenForSound() {
  function unlock() {
    if (document.hidden || !window.AudioContext) return;
    sound ??= mix(new AudioContext());
    // Safari juga mempunyai keadaan "interrupted" selepas panggilan telefon.
    if (sound.ctx.state !== "running") void sound.ctx.resume().catch(() => {});
  }
  function visibility() {
    if (!sound) return;
    if (document.hidden) void sound.ctx.suspend();
    else void sound.ctx.resume().catch(() => {});
  }
  function click(e: MouseEvent) {
    if (e.target instanceof Element && e.target.closest("button")) sound?.note(670, 0.069, 0.055, 0, undefined, 420);
  }
  const game = useGameStateStore.subscribe((s, prev) => {
    if (s.settings !== prev.settings) sound?.volume();
    if (s.player && prev.player && s.player.money > prev.player.money) {
      sound?.note(988, 0.21, 0.075, 0.16);
      sound?.note(1318, 0.34, 0.06, 0.25);
    }
  });
  const delivery = useDeliveryStore.subscribe(({ session: s }, { session: p }) => {
    if (!sound) return;
    // Telefon di meja isihan membaca kod bar.
    if (s.inbound !== p.inbound && s.panelOpen && diimbas(s.inbound) > diimbas(p.inbound)) sound.note(2050, 0.11, 0.07);
    if (s.cargo === p.cargo) return;
    if (s.cargo.length > p.cargo.length) {
      sound.rustle(960, 0.2, 0.19);
      sound.note(740, 0.12, 0.06, 0.08);
    }
    if (
      s.cargo.some(
        (q) => q.status === "delivered" && p.cargo.some((old) => old.id === q.id && old.status !== "delivered"),
      )
    ) {
      sound.rustle(1250, 0.25, 0.22);
      sound.note(523, 0.21, 0.085);
      sound.note(784, 0.28, 0.06, 0.095);
    }
  });
  const bisu = useBisu.subscribe(() => sound?.volume());
  // Ketikan jari hanya dikira gerak isyarat pengguna semasa dilepaskan.
  for (const jenis of GERAK_ISYARAT) window.addEventListener(jenis, unlock, true);
  window.addEventListener("click", click, true);
  document.addEventListener("visibilitychange", visibility);
  return () => {
    game();
    delivery();
    bisu();
    for (const jenis of GERAK_ISYARAT) window.removeEventListener(jenis, unlock, true);
    window.removeEventListener("click", click, true);
    document.removeEventListener("visibilitychange", visibility);
    void sound?.ctx.close();
    sound = undefined;
  };
}
