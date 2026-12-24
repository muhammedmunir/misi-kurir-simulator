import { createSession } from "@/lib/delivery-system";
import { useOnlineWorld } from "@/lib/online-world";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ManifestSummaryPanel } from "./ManifestSummaryPanel";

let root: Root;
let container: HTMLDivElement;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  useGameStateStore.getState().createNewGame("Kurier Ujian");
  useDeliveryStore.setState({
    session: {
      ...createSession(),
      summary: {
        manifestId: "m1",
        delivered: 2,
        returned: 0,
        refused: 0,
        earned: 24,
        xp: 30,
        durationMs: 60_000,
        codCollected: 0,
      },
    },
  });
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root.render(<ManifestSummaryPanel />));
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  useOnlineWorld.setState({ active: false });
  useDeliveryStore.getState().reset();
  useGameStateStore.getState().resetGame();
  vi.unstubAllGlobals();
});

it("misi harian dan reputasi hanya ditunjukkan dalam permainan solo", () => {
  expect(container.textContent).toContain("Misi harian siap");
  expect(container.textContent).toContain("Reputasi");
  act(() => useOnlineWorld.setState({ active: true }));
  expect(container.textContent).toContain("Dihantar");
  expect(container.textContent).not.toContain("Misi harian siap");
  expect(container.textContent).not.toContain("Reputasi");
});
