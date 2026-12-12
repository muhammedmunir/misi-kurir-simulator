import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRoom, joinRoom, leaveRoom, useOnline } from "./online-client";

class FakeSocket extends EventTarget {
  static latest: FakeSocket;
  sent: unknown[] = [];
  constructor(readonly url: string) {
    super();
    FakeSocket.latest = this;
  }
  send(data: string) {
    this.sent.push(JSON.parse(data));
  }
  close() {
    this.dispatchEvent(new Event("close"));
  }
  receive(data: unknown) {
    this.dispatchEvent(new MessageEvent("message", { data: JSON.stringify(data) }));
  }
}

beforeEach(() => {
  vi.stubEnv("VITE_ONLINE_URL", "http://localhost:8787");
  vi.stubGlobal("WebSocket", FakeSocket);
});
afterEach(() => {
  leaveRoom();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("klien online", () => {
  it("membuat POST dan menyambung ke kod yang diterima melalui WSS", async () => {
    vi.stubEnv("VITE_ONLINE_URL", "https://example.test/base///");
    const fetchRoom = vi.fn().mockResolvedValue(new Response(JSON.stringify({ code: "ABCDEF" }), { status: 201 }));
    vi.stubGlobal("fetch", fetchRoom);
    await createRoom("Ali");
    expect(fetchRoom).toHaveBeenCalledWith("https://example.test/base/bilik", {
      method: "POST",
      signal: expect.any(AbortSignal),
    });
    expect(FakeSocket.latest.url).toBe("wss://example.test/base/bilik/ABCDEF");
    FakeSocket.latest.receive({ t: "welcome", v: 1, you: "a", code: "ABCDEF", players: [{ id: "a", name: "Ali" }] });
    expect(useOnline.getState().status).toBe("dalam-bilik");
  });

  it("melaporkan fetch gagal dan tidak membuka soket", async () => {
    const previous = FakeSocket.latest;
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
    await createRoom("Ali");
    expect(FakeSocket.latest).toBe(previous);
    expect(useOnline.getState()).toMatchObject({ status: "luar", error: "Tidak dapat menyambung ke pelayan online." });
  });
  it("menghantar hello dan mengemas kini senarai hingga keluar", () => {
    joinRoom("ABCDEF", "Ali");
    const socket = FakeSocket.latest;
    socket.dispatchEvent(new Event("open"));
    expect(socket.sent[0]).toMatchObject({ t: "hello", v: 1, name: "Ali" });
    socket.receive({ t: "welcome", v: 1, you: "a", code: "ABCDEF", players: [{ id: "a", name: "Ali" }] });
    socket.receive({ t: "join", player: { id: "b", name: "Siti" } });
    expect(useOnline.getState()).toMatchObject({
      status: "dalam-bilik",
      players: [
        { id: "a", name: "Ali" },
        { id: "b", name: "Siti" },
      ],
    });
    socket.receive({ t: "leave", id: "b" });
    expect(useOnline.getState().players).toEqual([{ id: "a", name: "Ali" }]);
    leaveRoom();
    expect(useOnline.getState()).toMatchObject({ status: "luar", players: [], error: null });
  });

  it("mengekalkan ralat pelayan selepas soket ditutup", () => {
    joinRoom("ABCDEF", "Ali");
    FakeSocket.latest.receive({ t: "err", code: "diganti" });
    expect(useOnline.getState().status).toBe("luar");
    expect(useOnline.getState().error).toMatch(/tab lain/);
  });

  it("melaporkan putus sambungan sebelum welcome", () => {
    joinRoom("ABCDEF", "Ali");
    FakeSocket.latest.close();
    expect(useOnline.getState().error).toBe("Tidak dapat menyambung ke pelayan online.");
  });
});
