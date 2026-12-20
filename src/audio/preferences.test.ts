import { createSettings } from "@/store/gamestate";
import { afterEach, expect, it } from "vitest";
import { audioPreferences, rememberAudio } from "./preferences";

afterEach(() => localStorage.removeItem("mks.audio.v1"));
it("pilihan audio dikekalkan berasingan daripada pilihan grafik", () => {
  const settings = { ...createSettings(), soundEnabled: false, masterVolume: 0.27, musicVolume: 0, sfxVolume: 0.9 };
  rememberAudio(settings);
  expect(createSettings()).toMatchObject({ masterVolume: 0.27, musicVolume: 0, sfxVolume: 0.9, soundEnabled: false });
  expect(audioPreferences()).not.toHaveProperty("graphicsPreset");
});
it("nilai rosak tidak dihantar kepada AudioParam", () => {
  localStorage.setItem("mks.audio.v1", '{"sfxVolume":-2,"masterVolume":"1","musicVolume":4}');
  expect(audioPreferences()).toEqual({ sfxVolume: 0, musicVolume: 1 });
  localStorage.setItem("mks.audio.v1", "{");
  expect(audioPreferences()).toEqual({});
});
