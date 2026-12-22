import { useGameStateStore } from "@/store/gamestate";
import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ProfilePanel } from "./ProfilePanel";

let root: Root;
let container: HTMLDivElement;

const mockPlayer = {
  id: "player-1",
  name: "Kurier Test",
  level: 3,
  xp: 150,
  xpToNext: 300,
  reputation: 65,
  totalDeliveries: 20,
  successfulDeliveries: 16,
  failedDeliveries: 4,
  totalEarnings: 50000,
  money: 20000,
  createdAt: Date.now() - 86400000,
  updatedAt: Date.now(),
  currentVehicleId: "motor-1",
  unlockedAreas: ["bandar" as const],
};

const mockPlayerZero = {
  id: "player-2",
  name: "Kurier Baharu",
  level: 1,
  xp: 0,
  xpToNext: 100,
  reputation: 50,
  totalDeliveries: 0,
  successfulDeliveries: 0,
  failedDeliveries: 0,
  totalEarnings: 0,
  money: 5000,
  createdAt: Date.now(),
  updatedAt: Date.now(),
  currentVehicleId: "motor-1",
  unlockedAreas: ["bandar" as const],
};

function renderPanel(player = mockPlayer, onClose = vi.fn()) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    useGameStateStore.setState({ player });
    root.render(<ProfilePanel onClose={onClose} />);
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  useGameStateStore.setState(useGameStateStore.getInitialState());
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  useGameStateStore.setState(useGameStateStore.getInitialState());
});

describe("ProfilePanel", () => {
  it("renders nothing when player is null", () => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => {
      useGameStateStore.setState({ player: null });
      root.render(<ProfilePanel onClose={vi.fn()} />);
    });
    expect(container.querySelector('[aria-label="Profil Kurier"]')).toBeNull();
  });

  it("displays success rate when totalDeliveries > 0", () => {
    renderPanel(mockPlayer);

    expect(container.textContent).toContain("Profil Kurier");
    expect(container.textContent).toContain("Lv.3");
    expect(container.textContent).toContain("150 / 300");
    expect(container.textContent).toContain("65 / 100");
    expect(container.textContent).toContain("20"); // Jumlah penghantaran
    expect(container.textContent).toContain("16"); // Berjaya
    expect(container.textContent).toContain("4"); // Gagal
    expect(container.textContent).toContain("80%"); // Kadar kejayaan
    expect(container.textContent).toContain("RM50,000.00"); // Jumlah pendapatan
    expect(container.textContent).toContain("RM20,000.00"); // Wang semasa
  });

  it("displays dash for success rate when totalDeliveries === 0", () => {
    renderPanel(mockPlayerZero);

    expect(container.textContent).toContain("Belum ada"); // Kadar kejayaan tanpa penghantaran
    expect(container.textContent).toContain("0"); // Jumlah penghantaran
  });

  it("calls onClose when Escape key is pressed", () => {
    const onClose = vi.fn();
    renderPanel(mockPlayer, onClose);

    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("renders 5 reputation stars with correct colors for reputation 60", () => {
    const player60 = { ...mockPlayer, reputation: 60 };
    renderPanel(player60);

    const stars = Array.from(container.querySelectorAll("span"), (s) => (s.textContent === "★" ? s : null)).filter(
      Boolean,
    ) as HTMLSpanElement[];

    expect(stars).toHaveLength(5);
    // First 3 should be gold (rgb(245, 158, 11) = #f59e0b), last 2 should be dim
    expect(stars[0].style.color).toBe("rgb(245, 158, 11)");
    expect(stars[1].style.color).toBe("rgb(245, 158, 11)");
    expect(stars[2].style.color).toBe("rgb(245, 158, 11)");
    expect(stars[3].style.color).toBe("rgba(255, 255, 255, 0.25)");
    expect(stars[4].style.color).toBe("rgba(255, 255, 255, 0.25)");
  });

  it("renders 5 reputation stars with correct colors for reputation 100", () => {
    const player100 = { ...mockPlayer, reputation: 100 };
    renderPanel(player100);

    const stars = Array.from(container.querySelectorAll("span"), (s) => (s.textContent === "★" ? s : null)).filter(
      Boolean,
    ) as HTMLSpanElement[];

    expect(stars).toHaveLength(5);
    // All 5 should be gold
    for (const star of stars) {
      expect(star.style.color).toBe("rgb(245, 158, 11)");
    }
  });
});
