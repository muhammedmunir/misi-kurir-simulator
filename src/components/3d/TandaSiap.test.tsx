import { siapMuat, useMuat } from "@/store/muat";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { TandaSiap } from "./TandaSiap";

vi.mock("@react-three/fiber", () => ({ useFrame: () => {} }));
vi.mock("@react-three/drei", () => ({ useProgress: { getState: () => ({ active: false, loaded: 0 }) } }));

it("kanvas yang dibuang selepas konteks hilang tidak membuka semula skrin muat", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  siapMuat();
  const akar = createRoot(document.createElement("div"));
  act(() => akar.render(<TandaSiap />));
  expect(useMuat.getState().siap).toBe(false);
  siapMuat();
  act(() => akar.unmount());
  expect(useMuat.getState().siap).toBe(true);
  vi.unstubAllGlobals();
});
