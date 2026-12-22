// @vitest-environment jsdom
import { courierLookOf, lookCode } from "@/data/courier-look";
import { useGameStateStore } from "@/store/gamestate";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { FactoryWorkers } from "./FactoryWorkers";

vi.mock("@/lib/delivery-system", async (load) => ({
  ...(await load<typeof import("@/lib/delivery-system")>()),
  palletsAt: () => [{}],
}));

vi.mock("./CharacterGLB", () => ({
  CharacterGLB: ({
    model,
    characterSet,
    look,
    dockWorker,
    clip,
  }: { dockWorker: boolean; clip: string; model: string; characterSet: string; look?: string }) => (
    <span
      data-model={model}
      data-set={characterSet}
      data-worker={dockWorker}
      data-clip={clip}
      data-look={lookCode(courierLookOf(look))}
    />
  ),
}));

it("pekerja kilang kekal memakai seragam biru apabila kurier pemain memilih merah", () => {
  const previous = useGameStateStore.getState();
  try {
    previous.createNewGame("Solo", "perempuan-merah");
    const host = document.createElement("div");
    host.innerHTML = renderToStaticMarkup(<FactoryWorkers />);
    const workers = [...host.querySelectorAll<HTMLElement>('[data-model="courier"]')];
    expect(workers).toHaveLength(3);
    for (const worker of workers) {
      expect(worker.getAttribute("data-set")).toBe("realistik");
      expect(worker.dataset.worker).toBe("true");
      expect(worker.dataset.clip).toBe("idle");
      expect(worker.getAttribute("data-look")).toBe("lelaki-biru");
    }
  } finally {
    useGameStateStore.setState(previous, true);
  }
});
