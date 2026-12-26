import { describe, expect, it } from "vitest";
import { INTERP_DELAY_MS, MAX_EXTRAPOLATE_MS, createTrack, pushSample, sampleTrack } from "./remote-track";

/** Kedudukan paling jauh yang dilukis selepas sampel terakhir pada `at`. */
function terjauh(track: ReturnType<typeof createTrack>, at: number, x: number) {
  let jauh = 0;
  for (let t = 0; t <= MAX_EXTRAPOLATE_MS + 200; t += 10) {
    jauh = Math.max(jauh, Math.abs((sampleTrack(track, at + INTERP_DELAY_MS + t)?.x ?? x) - x));
  }
  return jauh;
}

describe("ramalan gerakan apabila mesej tiba bertindih", () => {
  it("pejalan kaki tidak terpelanting apabila dua mesej tiba 5 ms berselang", () => {
    const tr = createTrack();
    pushSample(tr, { x: 14, z: 0, h: 0, vk: "kaki", s: 0.9 }, 1000);
    pushSample(tr, { x: 14.4, z: 0, h: 0, vk: "kaki", s: 0.8 }, 1005);
    expect(terjauh(tr, 1005, 14.4)).toBeLessThan(0.5);
  });

  it("motor laju kekal dalam jarak yang boleh ditempuhnya", () => {
    const tr = createTrack();
    pushSample(tr, { x: 0, z: 0, h: 0, vk: "motor", s: 20 }, 1000);
    pushSample(tr, { x: 5, z: 0, h: 0, vk: "motor", s: 20 }, 1004);
    const jauh = terjauh(tr, 1004, 5);
    expect(jauh).toBeGreaterThan(5);
    expect(jauh).toBeLessThanOrEqual(9.001);
  });

  it("kelajuan yang dilaporkan melebihi had kenderaan tidak dipercayai", () => {
    const tr = createTrack();
    pushSample(tr, { x: 0, z: 0, h: 0, vk: "kaki", s: 5 }, 1000);
    pushSample(tr, { x: 0.4, z: 0, h: 0, vk: "kaki", s: 60 }, 1002);
    expect(terjauh(tr, 1002, 0.4)).toBeLessThan(2.5);
  });
});
