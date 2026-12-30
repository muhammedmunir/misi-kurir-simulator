import { readFileSync } from "node:fs";
import { beforeEach, expect, it, vi } from "vitest";

const html = readFileSync("index.html", "utf8");
const [, pemulihan, , , kemajuan] = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
const ASAL = "https://contoh.test";

/** Skrip sebaris dijalankan dengan `location` dan `sessionStorage` tiruan; jsdom tidak boleh memuat semula. */
function pasang(storan: Pick<Storage, "getItem" | "setItem">) {
  const reload = vi.fn();
  const pendengar: Record<string, (e: unknown) => void> = {};
  new Function("location", "sessionStorage", "addEventListener", pemulihan)(
    { origin: ASAL, reload },
    storan,
    (nama: string, f: (e: unknown) => void) => {
      pendengar[nama] = f;
    },
  );
  return { reload, gagal: (tagName: string, src: string) => pendengar.error({ target: { tagName, src } }) };
}
const nota = () => document.getElementById("mula-lambat") as HTMLElement;

beforeEach(() => {
  document.body.innerHTML = new DOMParser().parseFromString(html, "text/html").body.innerHTML;
});

it("kod utama yang gagal kali kedua membuka butang muat semula, bukan skrin tersekat", () => {
  const isi = new Map<string, string>();
  const p = pasang({ getItem: (k) => isi.get(k) ?? null, setItem: (k, v) => void isi.set(k, v) });
  p.gagal("SCRIPT", `${ASAL}/assets/index.js`);
  expect(p.reload).toHaveBeenCalledTimes(1);
  expect(nota().hidden).toBe(true);
  p.gagal("SCRIPT", `${ASAL}/assets/index.js`);
  expect(p.reload).toHaveBeenCalledTimes(1);
  expect(nota().hidden).toBe(false);
  expect(nota().textContent).toContain("tidak dapat dimuatkan");
});

it("storan yang disekat terus memberi butang muat semula", () => {
  const sekat = () => {
    throw new Error("disekat");
  };
  const p = pasang({ getItem: sekat, setItem: sekat });
  p.gagal("SCRIPT", `${ASAL}/assets/index.js`);
  expect(p.reload).not.toHaveBeenCalled();
  expect(nota().hidden).toBe(false);
});

it("fon luar yang disekat tidak memuat semula permainan", () => {
  const p = pasang({ getItem: () => null, setItem: () => {} });
  p.gagal("LINK", "https://fonts.googleapis.com/css2?family=Barlow");
  expect(p.reload).not.toHaveBeenCalled();
  expect(nota().hidden).toBe(true);
});

it("nota sambungan perlahan muncul walaupun kod utama belum tiba", () => {
  vi.useFakeTimers();
  try {
    new Function(kemajuan)();
    vi.advanceTimersByTime(29_000);
    expect(nota().hidden).toBe(true);
    vi.advanceTimersByTime(2_000);
    expect(nota().hidden).toBe(false);
  } finally {
    clearInterval((window as { __mulaBar?: number }).__mulaBar);
    vi.useRealTimers();
  }
});

it("grafik yang tersekat menyebut punca sebenar dan butangnya memilih rupa ringan", async () => {
  vi.useFakeTimers();
  try {
    const { LANGKAH_CAHAYA, maju } = await import("@/store/muat");
    const { tutupPembuka } = await import("./pembuka");
    localStorage.setItem("mks.rupa.v2", "baharu");
    void tutupPembuka();
    maju(0.88, LANGKAH_CAHAYA);
    vi.advanceTimersByTime(31_000);
    expect(nota().hidden).toBe(false);
    expect(nota().textContent).not.toContain("internet");
    const butang = nota().querySelector("button") as HTMLButtonElement;
    expect(butang.textContent).toBe("Guna rupa ringan");
    butang.removeAttribute("onclick");
    butang.click();
    expect(localStorage.getItem("mks.rupa.v2")).toBeNull();
  } finally {
    vi.useRealTimers();
  }
});
