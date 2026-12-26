import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ambilSambung, dengarSambung } from "./sambung";

const JAM = 60 * 60_000;
let nampak: DocumentVisibilityState = "visible";
let henti = () => {};
const lihat = (v: DocumentVisibilityState) => {
  nampak = v;
  document.dispatchEvent(new Event("visibilitychange"));
};

beforeEach(() => {
  sessionStorage.clear();
  nampak = "visible";
  vi.spyOn(document, "visibilityState", "get").mockImplementation(() => nampak);
});
afterEach(() => {
  henti();
  vi.restoreAllMocks();
});

it("halaman yang dimatikan di latar semasa bermain disambung sekali sahaja", () => {
  henti = dengarSambung(() => true);
  lihat("hidden");
  expect(ambilSambung()).toBe(true);
  expect(ambilSambung()).toBe(false);
});

it("kembali seperti biasa, menu dan bilik online tidak meninggalkan tanda", () => {
  let solo = true;
  henti = dengarSambung(() => solo);
  lihat("hidden");
  lihat("visible");
  expect(ambilSambung()).toBe(false);
  solo = false;
  lihat("hidden");
  expect(ambilSambung()).toBe(false);
});

it("muat semula tidak disambung, dalam mana-mana susunan peristiwa", () => {
  henti = dengarSambung(() => true);
  window.dispatchEvent(new Event("pagehide"));
  lihat("hidden");
  expect(ambilSambung()).toBe(false);
  window.dispatchEvent(new Event("pageshow"));
  lihat("hidden");
  window.dispatchEvent(new Event("pagehide"));
  expect(ambilSambung()).toBe(false);
});

it("tanda lama, rosak atau dari masa hadapan diabaikan", () => {
  for (const nilai of [`${Date.now() - JAM}`, "rosak", `${Date.now() + JAM}`]) {
    sessionStorage.setItem("mks-sambung", nilai);
    expect(ambilSambung()).toBe(false);
  }
});
