/**
 * Bunyi enjin motor kapcai dijana dengan Web Audio (tiada fail audio):
 * dua osilator gigi gergaji (asas + oktaf bawah) melalui penapis lulus rendah.
 * Pic dan kelantangan mengikut laju dan pendikit.
 */

/** Pic (Hz) bagi nisbah laju 0…1: melahu 38 Hz hingga 150 Hz. */
export function enginePitch(speedRatio: number, throttle: number): number {
  const r = Math.max(0, Math.min(1, speedRatio));
  return 38 + 112 * r + (throttle > 0.15 ? 10 : 0);
}

/** Kelantangan 0…1: rendah semasa melahu, naik dengan pendikit dan laju. */
export function engineGain(speedRatio: number, throttle: number): number {
  const r = Math.max(0, Math.min(1, speedRatio));
  return 0.05 + 0.08 * r + (throttle > 0.15 ? 0.04 : 0);
}

export function createEngineSound(ctx: AudioContext, destination: AudioNode) {
  const out = ctx.createGain();
  out.gain.value = 0;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 600;
  filter.Q.value = 4;
  const base = ctx.createOscillator();
  base.type = "sawtooth";
  const sub = ctx.createOscillator();
  sub.type = "square";
  const subGain = ctx.createGain();
  subGain.gain.value = 0.5;
  base.connect(filter);
  sub.connect(subGain).connect(filter);
  filter.connect(out).connect(destination);
  base.start();
  sub.start();

  return {
    update(running: boolean, speedRatio: number, throttle: number, kind: string) {
      const electric = kind === "electric";
      const wave = electric ? "sine" : "sawtooth";
      if (base.type !== wave) base.type = wave;
      subGain.gain.value = electric ? 0 : kind === "car" ? 0.68 : 0.4;
      const t = ctx.currentTime;
      const hz = enginePitch(speedRatio, throttle) * (kind === "car" ? 0.72 : electric ? 3.1 : 1);
      base.frequency.setTargetAtTime(hz, t, 0.08);
      sub.frequency.setTargetAtTime(hz / 2, t, 0.08);
      filter.frequency.setTargetAtTime(400 + hz * 6, t, 0.1);
      out.gain.setTargetAtTime(running ? engineGain(speedRatio, throttle) * (electric ? 0.22 : 0.65) : 0, t, 0.15);
    },
  };
}
