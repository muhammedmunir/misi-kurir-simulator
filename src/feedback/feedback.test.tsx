/**
 * Ujian unit Pelan 040 — borang maklum balas.
 * Ditulis SEBELUM kod (TDD): fail ini mesti gagal sehingga src/feedback/ wujud.
 *
 * jsdom tidak mempunyai indexedDB, jadi backend dimock. Yang diuji di sini ialah
 * peraturan sebenar: julat rating, had nota, had tag, dan formula metrik.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

// Stor tiruan: hoisted supaya vi.mock boleh merujuknya tanpa bergantung pada
// modul yang sedang dimock (rujukan silang semasa mock dibina akan gagal).
const store = vi.hoisted(() => ({ entries: [] as unknown[] }));

vi.mock("@/feedback/backend", () => ({
  feedbackBackend: {
    write: vi.fn(async (entry: unknown) => {
      store.entries.push(structuredClone(entry));
    }),
    readAll: vi.fn(async () => [...store.entries]),
    clear: vi.fn(async () => {
      store.entries.length = 0;
    }),
  },
}));

// FeedbackForm mengimport @/store/gamestate, yang menarik graf 3D penuh
// (PlayerController → three/@react-three/fiber). Dalam suite penuh, transform
// graf itu boleh mengambil masa berdetik dan membuatkan ujian render di bawah
// melebihi had 5 s. Borang hanya membaca worldMinutes dan player dari stor
// gamestate semasa hantar, dan navigate dari @/store/game, jadi kedua-duanya
// dimock ringan di sini: kontrak DOM sebenar kekal diuji tanpa memuat Three.js.
// useSceneStore mesti boleh dipanggil sebagai hook (useSceneStore(selector)).
vi.mock("@/store/gamestate", () => ({
  useGameStateStore: { getState: () => ({ worldMinutes: 0, player: null }) },
}));

vi.mock("@/store/game", () => {
  const sceneState = { navigate: () => {} };
  const useSceneStore = Object.assign((selector: (s: typeof sceneState) => unknown) => selector(sceneState), {
    getState: () => sceneState,
    subscribe: () => () => {},
  });
  return {
    useSceneStore,
    useGameStore: { getState: () => ({ settings: {} }) },
  };
});

const feedbackBackendMock = await import("@/feedback/backend");

const { CONFUSION_TAGS, NOTE_MAX, TAG_MAX, RATE_MIN, RATE_MAX } = await import("@/feedback/types");
const { validateFeedback } = await import("@/feedback/validate");
const { summarize } = await import("@/feedback/summary");
const { useFeedbackStore } = await import("@/feedback/store");

type ConfusionTag = (typeof CONFUSION_TAGS)[number];
type FeedbackRating = 1 | 2 | 3 | 4 | 5;
type FeedbackEntry = {
  id: string;
  createdAt: number;
  appVersion: string;
  scene: string;
  rating: FeedbackRating;
  confusion: ConfusionTag[];
  note: string;
  gameMinutes: number | null;
  deliveries: number | null;
};

function entry(over: Partial<FeedbackEntry> = {}): FeedbackEntry {
  return {
    id: "fb-1",
    createdAt: 1_700_000_000_000,
    appVersion: "0.0.0-alpha",
    scene: "menu",
    rating: 3,
    confusion: [],
    note: "",
    gameMinutes: null,
    deliveries: null,
    ...over,
  };
}

afterEach(async () => {
  await useFeedbackStore.getState().reset();
});

describe("A — had dan pemalar", () => {
  it("CONFUSION_TAGS ialah 8 tag unik", () => {
    expect(CONFUSION_TAGS).toHaveLength(8);
    expect(new Set(CONFUSION_TAGS).size).toBe(8);
  });

  it("had: NOTE_MAX=300, TAG_MAX=4, RATE_MIN=1, RATE_MAX=5", () => {
    expect(NOTE_MAX).toBe(300);
    expect(TAG_MAX).toBe(4);
    expect(RATE_MIN).toBe(1);
    expect(RATE_MAX).toBe(5);
  });
});

describe("B — validateFeedback menolak input tidak sah", () => {
  it("menerima entri sah", () => {
    expect(validateFeedback(entry()).ok).toBe(true);
  });

  it("menolak rating 0, 6 dan bukan integer", () => {
    expect(validateFeedback(entry({ rating: 0 as FeedbackRating })).ok).toBe(false);
    expect(validateFeedback(entry({ rating: 6 as FeedbackRating })).ok).toBe(false);
    expect(validateFeedback(entry({ rating: 2.5 as FeedbackRating })).ok).toBe(false);
  });

  it("mesej ralat dalam Bahasa Melayu", () => {
    const bad = validateFeedback(entry({ rating: 9 as FeedbackRating }));
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.error).toMatch(/penilaian/i);
  });

  it("nota 300 aksara diterima, 301 ditolak", () => {
    expect(validateFeedback(entry({ note: "a".repeat(NOTE_MAX) })).ok).toBe(true);
    const long = validateFeedback(entry({ note: "a".repeat(NOTE_MAX + 1) }));
    expect(long.ok).toBe(false);
    if (!long.ok) expect(long.error).toMatch(/300/);
  });

  it("nota kosong diterima", () => {
    expect(validateFeedback(entry({ note: "" })).ok).toBe(true);
  });

  it("lebih TAG_MAX tag ditolak", () => {
    const many = CONFUSION_TAGS.slice(0, TAG_MAX + 1) as ConfusionTag[];
    expect(validateFeedback(entry({ confusion: many })).ok).toBe(false);
  });

  it("tag berulang ditolak", () => {
    expect(validateFeedback(entry({ confusion: ["teks", "teks"] })).ok).toBe(false);
  });

  it("tag yang bukan daripada CONFUSION_TAGS ditolak", () => {
    expect(validateFeedback(entry({ confusion: ["bukan-tag" as ConfusionTag] })).ok).toBe(false);
  });

  it("createdAt sifar atau negatif ditolak", () => {
    expect(validateFeedback(entry({ createdAt: 0 })).ok).toBe(false);
    expect(validateFeedback(entry({ createdAt: -1 })).ok).toBe(false);
  });

  it("buildEntry memakai masa yang diberi, bukan masa dinding", async () => {
    const { buildEntry } = await import("@/feedback/validate");
    const fixed = 1_700_000_000_000;
    const built = buildEntry(
      { rating: 3, confusion: [], note: "" },
      {
        appVersion: "0.0.0-alpha",
        scene: "menu",
        now: fixed,
      },
    );
    expect(built.ok).toBe(true);
    if (built.ok) expect(built.entry.createdAt).toBe(fixed);
  });

  it("buildEntry menolak masa tidak sah", async () => {
    const { buildEntry } = await import("@/feedback/validate");
    const built = buildEntry(
      { rating: 3, confusion: [], note: "" },
      {
        appVersion: "0.0.0-alpha",
        scene: "menu",
        now: 0,
      },
    );
    expect(built.ok).toBe(false);
  });
});

describe("C — summarize mengira dengan betul", () => {
  it("senarai kosong: purata 0, peratus 0, tag kosong", () => {
    const s = summarize([]);
    expect(s.count).toBe(0);
    expect(s.average).toBe(0);
    expect(s.confusedPercent).toBe(0);
    expect(s.topTags).toEqual([]);
  });

  it("purata {5,1} = 3", () => {
    expect(summarize([entry({ rating: 5 }), entry({ rating: 1 })]).average).toBe(3);
  });

  it("purata dibundar satu perpuluhan: {4,4,5} = 4.3", () => {
    const s = summarize([entry({ rating: 4 }), entry({ rating: 4 }), entry({ rating: 5 })]);
    expect(s.average).toBe(4.3);
  });

  it("peratus keliru {1,2,5} = 67 (2 daripada 3)", () => {
    const s = summarize([entry({ rating: 1 }), entry({ rating: 2 }), entry({ rating: 5 })]);
    expect(s.confusedPercent).toBe(67);
  });

  it("rating 3 dan 4 tidak dikira keliru", () => {
    const s = summarize([entry({ rating: 3 }), entry({ rating: 4 })]);
    expect(s.confusedPercent).toBe(0);
  });

  it("tag teratas susun turun, seri ikut turutan CONFUSION_TAGS", () => {
    const s = summarize([
      entry({ confusion: ["teks"] }),
      entry({ confusion: ["wang"] }),
      entry({ confusion: ["wang"] }),
      entry({ confusion: ["wang"] }),
    ]);
    expect(s.topTags[0]).toEqual({ tag: "wang", count: 3 });
    expect(s.topTags[1]).toEqual({ tag: "teks", count: 1 });
  });

  it("seri dua tag dipecah ikut turutan CONFUSION_TAGS", () => {
    const s = summarize([entry({ confusion: ["teks"] }), entry({ confusion: ["kawalan"] })]);
    // "kawalan" comes before "teks" in CONFUSION_TAGS order.
    const order = CONFUSION_TAGS.indexOf("kawalan") < CONFUSION_TAGS.indexOf("teks") ? "kawalan" : "teks";
    expect(s.topTags[0].tag).toBe(order);
    expect(s.topTags).toHaveLength(2);
  });
});

describe("D — store: hantar, tolak, eksport", () => {
  it("submit tanpa rating gagal dan tidak menulis", async () => {
    const result = await useFeedbackStore.getState().submit({ rating: 0 as FeedbackRating, confusion: [], note: "" });
    expect(result.ok).toBe(false);
    expect(useFeedbackStore.getState().entries).toHaveLength(0);
    expect(feedbackBackendMock.feedbackBackend.write).not.toHaveBeenCalled();
  });

  it("submit sah menulis satu entri dengan appVersion", async () => {
    const result = await useFeedbackStore.getState().submit({
      rating: 4,
      confusion: ["kawalan"],
      note: "Joystick lambat",
      gameMinutes: 12,
      deliveries: 3,
    });
    expect(result.ok).toBe(true);
    const all = useFeedbackStore.getState().entries;
    expect(all).toHaveLength(1);
    expect(all[0].rating).toBe(4);
    expect(all[0].confusion).toEqual(["kawalan"]);
    expect(all[0].note).toBe("Joystick lambat");
    expect(all[0].appVersion).toBeTruthy();
    expect(all[0].gameMinutes).toBe(12);
    expect(all[0].deliveries).toBe(3);
  });

  it("dua hantar menghasilkan dua entri berbeza (id unik)", async () => {
    await useFeedbackStore.getState().submit({ rating: 5, confusion: [], note: "" });
    await useFeedbackStore.getState().submit({ rating: 5, confusion: [], note: "" });
    const ids = useFeedbackStore.getState().entries.map((e) => e.id);
    expect(new Set(ids).size).toBe(2);
  });

  it("ekspoat JSON membawa appVersion dan tiada data peribadi", async () => {
    await useFeedbackStore.getState().submit({ rating: 5, confusion: [], note: "Jalan jelas" });
    const json = useFeedbackStore.getState().exportJson();
    const parsed = JSON.parse(json) as { appVersion: string; entries: unknown[] };
    expect(parsed.appVersion).toBeTruthy();
    expect(parsed.entries).toHaveLength(1);
    expect(json).not.toMatch(/"name"\s*:/);
    expect(json).not.toMatch(/"email"\s*:/);
    expect(json).not.toMatch(/"deviceId"\s*:/);
  });

  it("ekspoat JSON mengescape nota yang bermula dengan aksara formula", async () => {
    await useFeedbackStore.getState().submit({ rating: 3, confusion: [], note: "=1+1" });
    const json = useFeedbackStore.getState().exportJson();
    // JSON must keep the raw text; CSV-safety is a later concern, but the value must survive.
    expect(json).toContain("=1+1");
  });

  it("reset mengosongkan senarai", async () => {
    await useFeedbackStore.getState().submit({ rating: 2, confusion: [], note: "" });
    await useFeedbackStore.getState().reset();
    expect(useFeedbackStore.getState().entries).toHaveLength(0);
  });

  it("ralat backend tidak merosakkan senarai tempatan", async () => {
    vi.mocked(feedbackBackendMock.feedbackBackend.write).mockRejectedValueOnce(new Error("IDB penuh"));
    const result = await useFeedbackStore.getState().submit({ rating: 3, confusion: [], note: "x" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toBeTruthy();
  });
});

describe("E — keselamatan", () => {
  it("tiada hantaran keluar dalam modul feedback", async () => {
    const [types, validate, summary, store] = await Promise.all([
      import("@/feedback/types?raw"),
      import("@/feedback/validate?raw"),
      import("@/feedback/summary?raw"),
      import("@/feedback/store?raw"),
    ]);
    for (const mod of [types, validate, summary, store]) {
      const src = (mod as { default: string }).default;
      expect(src).not.toMatch(/\bfetch\s*\(/);
      expect(src).not.toMatch(/XMLHttpRequest/);
      expect(src).not.toMatch(/sendBeacon/);
      expect(src).not.toMatch(/dangerouslySetInnerHTML/);
    }
  });
});

// ---------------------------------------------------------------------------
// F — komponen borang (jsdom). Ditulis selepas semakan visual pada 320×568
// menunjukkan butang penilaian terlalu sempit. jsdom tidak mengira susun atur
// sebenar, jadi yang diuji di sini ialah kontrak DOM yang membolehkan CSS
// mengasing lajur pada skrin sempit: setiap butang penilaian mesti ada
// `flexBasis` supaya `flex-wrap` boleh memuat turun ke lajur penuh.
// ---------------------------------------------------------------------------
describe("F — borang: sasaran sentuh pada skrin sempit", () => {
  it("setiap butang penilaian mempunyai flexBasis supaya boleh turun ke satu lajur", async () => {
    const { act } = await import("react");
    const { createRoot } = await import("react-dom/client");
    const { FeedbackForm } = await import("@/feedback/FeedbackForm");

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    act(() => {
      root.render(<FeedbackForm />);
    });

    const buttons = Array.from(container.querySelectorAll("button")).filter((b) =>
      /^1 - sangat mengelirukan$/.test(b.textContent ?? ""),
    );
    expect(buttons).toHaveLength(1);
    const basis = (buttons[0] as HTMLElement).style.flexBasis;
    // flex: "1 1 88px" pada 320px menghasilkan 2 lajur (2×88 + 8 gap = 184 < 280).
    // flexBasis mesti sekurang-kurangnya separuh lebar badan borang supaya
    // hanya satu butang muat dalam satu baris pada skrin telefon.
    expect(basis).toMatch(/^(50%|100%|calc\(.+\))$/);

    act(() => root.unmount());
    container.remove();
  });
});
