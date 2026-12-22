export function createRainSound(ctx: AudioContext, destination: AudioNode) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  noise.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = 1350;
  filter.Q.value = 0.45;
  const out = ctx.createGain();
  out.gain.value = 0;
  noise.connect(filter).connect(out).connect(destination);
  noise.start();

  let wasAudible = false;
  let wasSheltered = false;
  return {
    /** Di bawah bumbung, hujan berbunyi lebih dalam dan lebih kuat seperti di atas zink. */
    update(audible: boolean, sheltered = false) {
      if (audible === wasAudible && sheltered === wasSheltered) return;
      wasAudible = audible;
      wasSheltered = sheltered;
      out.gain.setTargetAtTime(audible ? (sheltered ? 0.3 : 0.19) : 0, ctx.currentTime, 0.28);
      filter.frequency.setTargetAtTime(sheltered ? 620 : 1350, ctx.currentTime, 0.2);
    },
    dispose() {
      noise.stop();
    },
  };
}
