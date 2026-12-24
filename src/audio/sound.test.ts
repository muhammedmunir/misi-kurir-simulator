import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { listenForSound, worldAudio } from "./sound";

let keadaan: string;
const resume = vi.fn(async () => {
  keadaan = "running";
});

/** Nod Web Audio palsu: setiap kaedah memulangkan nod dan setiap parameter boleh ditulis. */
function nod(): unknown {
  return new Proxy(() => {}, {
    get: (_s, nama) => (nama === "getChannelData" ? () => new Float32Array(8) : nama === "length" ? 8 : nod()),
    set: () => true,
    apply: () => nod(),
  });
}

class KonteksPalsu {
  sampleRate = 8;
  currentTime = 0;
  destination = nod();
  resume = resume;
  close = async () => {};
  suspend = async () => {};
  get state() {
    return keadaan;
  }
  createGain = nod;
  createBuffer = nod;
  createBufferSource = nod;
  createBiquadFilter = nod;
  createOscillator = nod;
}

let henti: () => void;
beforeEach(() => {
  keadaan = "suspended";
  resume.mockClear();
  vi.stubGlobal("AudioContext", KonteksPalsu);
  henti = listenForSound();
});
afterEach(() => {
  henti();
  vi.unstubAllGlobals();
});

it.each(["pointerdown", "pointerup", "click", "keydown"])("%s menyambung audio yang digantung", (jenis) => {
  window.dispatchEvent(new Event(jenis));
  expect(worldAudio()).toBeDefined();
  expect(resume).toHaveBeenCalledTimes(1);
  window.dispatchEvent(new Event(jenis));
  expect(resume).toHaveBeenCalledTimes(1);
});

it("ketikan menyambung audio yang diganggu panggilan telefon", () => {
  window.dispatchEvent(new Event("pointerdown"));
  keadaan = "interrupted";
  resume.mockClear();
  window.dispatchEvent(new Event("pointerdown"));
  expect(resume).toHaveBeenCalledTimes(1);
});
