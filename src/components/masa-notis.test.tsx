import { useTempat } from "@/malam/tempat";
import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useMasaNotis } from "./masa-notis";

function Notis() {
  const [teks, set] = useState<string | undefined>("Pukul 8 malam");
  return <p>{useMasaNotis(teks, set, 8000)}</p>;
}
beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  useTempat.setState({ buka: null });
});

it("notis bersembunyi semasa panel tempat terbuka dan kembali untuk tempoh penuh", () => {
  const kotak = document.createElement("div");
  const akar = createRoot(kotak);
  act(() => akar.render(<Notis />));
  expect(kotak.textContent).toBe("Pukul 8 malam");
  act(() => useTempat.setState({ buka: "gerai" as never }));
  expect(kotak.textContent).toBe("");
  act(() => vi.advanceTimersByTime(20_000));
  act(() => useTempat.setState({ buka: null }));
  expect(kotak.textContent).toBe("Pukul 8 malam");
  act(() => vi.advanceTimersByTime(8000));
  expect(kotak.textContent).toBe("");
  act(() => akar.unmount());
});
