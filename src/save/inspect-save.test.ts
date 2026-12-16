/**
 * Pelan 052b-D: inspectSave membezakan empat keadaan simpanan tanpa melempar,
 * supaya UI Permainan Baru boleh bertanya dan bukan menindih senyap-senyap.
 */
import { restoreWorld } from "@/components/3d/player/world-state";
import type { SaveBackend } from "@/save/backend";
import { inspectSave } from "@/save/save-game";
import { buildSave } from "@/save/save-schema";
import { useGameStateStore } from "@/store/gamestate";
import { afterEach, describe, expect, it } from "vitest";

function validSave() {
  useGameStateStore.getState().createNewGame("Ali");
  restoreWorld({ pos: { x: 0, z: 0 }, onFoot: true, motor: { x: 2, z: 2, heading: 0 } });
  return JSON.parse(JSON.stringify(buildSave(1234)));
}

function backendWith(data: unknown): SaveBackend {
  return {
    read: async () => data,
    write: async () => {},
    clear: async () => {},
  };
}

afterEach(() => {
  useGameStateStore.setState({ player: null });
});

describe("inspectSave", () => {
  it("tiada simpanan → kind tiada", async () => {
    expect(await inspectSave(backendWith(null))).toEqual({ kind: "tiada" });
  });

  it("simpanan sah → kind ok dengan nama kurier", async () => {
    expect(await inspectSave(backendWith(validSave()))).toEqual({ kind: "ok", name: "Ali" });
  });

  it("simpanan rosak → kind rosak tanpa melempar", async () => {
    const broken = { ...validSave(), player: { name: 5 } };
    expect(await inspectSave(backendWith(broken))).toEqual({ kind: "rosak" });
  });

  it("ralat membaca → kind ralat tanpa melempar", async () => {
    const broken: SaveBackend = {
      read: async () => {
        throw new Error("IDB disekat");
      },
      write: async () => {},
      clear: async () => {},
    };
    expect(await inspectSave(broken)).toEqual({ kind: "ralat" });
  });
});
