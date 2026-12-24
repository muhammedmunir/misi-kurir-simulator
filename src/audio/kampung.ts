/** Bunyi kampung: ayam berkokok pada waktu pagi, ayam berketak dan air sungai yang dekat. Semua dijana oleh kod. */

/** Diisi oleh rupa yang melukisnya; rupa tanpa sungai atau ayam membiarkannya kosong. */
export const alam: {
  jarakSungai: ((x: number, z: number) => number) | null;
  ayam: readonly { x: number; z: number }[];
} = { jarakSungai: null, ayam: [] };

const KOKOK = { dari: 5.5 * 60, hingga: 9.5 * 60 };
const DENGAR_SUNGAI = 48;
const DENGAR_AYAM = 16;

/** Kuat ayam berkokok 0–1: paling kerap waktu subuh, reda menjelang 9:30 pagi, senyap selepas itu. */
export function kuatKokok(minit: number): number {
  const m = ((minit % 1440) + 1440) % 1440;
  if (m < KOKOK.dari || m > KOKOK.hingga) return 0;
  return 0.4 + 0.6 * (1 - (m - KOKOK.dari) / (KOKOK.hingga - KOKOK.dari));
}

/** Kuat bunyi 0–1 mengikut jarak (m) dari puncanya. */
export const kuatJarak = (jarak: number, had: number) => Math.max(0, 1 - Math.max(0, jarak) / had) ** 2;

export function createKampung(ctx: AudioContext, keluar: AudioNode, hingar: AudioBuffer) {
  const air = ctx.createBufferSource();
  air.buffer = hingar;
  air.loop = true;
  air.playbackRate.value = 0.62;
  const arus = ctx.createBiquadFilter();
  arus.type = "bandpass";
  arus.frequency.value = 760;
  arus.Q.value = 0.5;
  const kuatAir = ctx.createGain();
  kuatAir.gain.value = 0;
  air.connect(arus).connect(kuatAir).connect(keluar);
  air.start();

  /** Suara ayam: gelombang gergaji melalui rongga tekak. `nada` ialah [masa, Hz] dari permulaan. */
  function suara(mula: number, nada: readonly (readonly [number, number])[], kuat: number, rongga: number) {
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    const tekak = ctx.createBiquadFilter();
    tekak.type = "bandpass";
    tekak.frequency.value = rongga;
    tekak.Q.value = 1.6;
    const g = ctx.createGain();
    const tamat = nada[nada.length - 1][0];
    osc.frequency.setValueAtTime(nada[0][1], mula);
    for (const [t, hz] of nada.slice(1)) osc.frequency.linearRampToValueAtTime(hz, mula + t);
    g.gain.setValueAtTime(0, mula);
    g.gain.linearRampToValueAtTime(kuat, mula + Math.min(0.03, tamat * 0.3));
    g.gain.setValueAtTime(kuat, mula + tamat * 0.6);
    g.gain.linearRampToValueAtTime(0, mula + tamat);
    osc.connect(tekak).connect(g).connect(keluar);
    osc.start(mula);
    osc.stop(mula + tamat + 0.02);
  }

  function kokok(kuat: number) {
    const t = ctx.currentTime + 0.02;
    const n = 0.94 + Math.random() * 0.14;
    const pendek = (hz: number) =>
      [
        [0, hz * 0.8 * n],
        [0.05, hz * n],
        [0.15, hz * 0.86 * n],
      ] as const;
    suara(t, pendek(640), kuat * 0.75, 1350);
    suara(t + 0.24, pendek(760), kuat * 0.85, 1500);
    suara(t + 0.42, pendek(820), kuat * 0.85, 1600);
    suara(
      t + 0.64,
      [
        [0, 700 * n],
        [0.12, 960 * n],
        [0.5, 900 * n],
        [0.82, 700 * n],
        [1.05, 430 * n],
      ],
      kuat,
      1700,
    );
  }

  let kokokLagi = 0;
  let ketakLagi = 0;
  return {
    update({ x, z, minit, hujan }: { x: number; z: number; minit: number; hujan: boolean }) {
      const t = ctx.currentTime;
      kuatAir.gain.setTargetAtTime(0.34 * kuatJarak(alam.jarakSungai?.(x, z) ?? DENGAR_SUNGAI, DENGAR_SUNGAI), t, 0.4);
      const pagi = hujan ? 0 : kuatKokok(minit);
      if (t > kokokLagi) {
        if (pagi > 0 && kokokLagi > 0) kokok(0.05 + 0.07 * pagi * Math.random());
        kokokLagi = t + (kokokLagi === 0 ? 4 : 9 + Math.random() * 16);
      }
      if (t > ketakLagi) {
        let dekat = DENGAR_AYAM;
        for (const a of alam.ayam) dekat = Math.min(dekat, Math.hypot(a.x - x, a.z - z));
        const kuat = kuatJarak(dekat, DENGAR_AYAM);
        const siang = minit % 1440 > 390 && minit % 1440 < 1170;
        if (kuat > 0 && siang) {
          const kali = 2 + Math.floor(Math.random() * 3);
          for (let i = 0; i < kali; i++) {
            const hz = 430 + Math.random() * 90;
            suara(
              t + 0.02 + i * 0.19,
              [
                [0, hz],
                [0.03, hz * 1.25],
                [0.09, hz * 0.8],
              ],
              0.09 * kuat,
              1150,
            );
          }
        }
        ketakLagi = t + 1.6 + Math.random() * 2.8;
      }
    },
    senyap() {
      kuatAir.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
      kokokLagi = 0;
    },
  };
}
