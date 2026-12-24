import { usePentas } from "@/store/pentas";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { EngineAudio } from "./EngineAudio";

const palsu = vi.hoisted(() => ({ bingkai: () => {}, update: vi.fn(), stopWorld: vi.fn() }));
vi.mock("@react-three/fiber", () => ({
  useFrame: (f: () => void) => {
    palsu.bingkai = f;
  },
}));
vi.mock("./sound", () => ({ worldAudio: () => palsu }));
vi.mock("@/components/3d/rupa", () => ({ RUPA_BAHARU: false }));

afterEach(() => {
  usePentas.setState({ aktif: false });
  vi.unstubAllGlobals();
});

it("rupa ringan senyap di belakang menu dan berbunyi sebaik permainan bermula", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const akar = createRoot(document.createElement("div"));
  act(() => akar.render(<EngineAudio />));
  usePentas.setState({ aktif: true });
  palsu.bingkai();
  expect(palsu.update).not.toHaveBeenCalled();
  usePentas.setState({ aktif: false });
  palsu.bingkai();
  expect(palsu.update).toHaveBeenCalledTimes(1);
  act(() => akar.unmount());
});
