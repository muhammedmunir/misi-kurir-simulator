// @vitest-environment jsdom
import { onlineIdentity } from "@/lib/online-identity";
import { KUNCI_NAMA } from "@/lib/selaras";
import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PapanPendahulu } from "./PapanPendahulu";

let root: Root;
let host: HTMLDivElement;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubEnv("VITE_ONLINE_URL", "https://contoh.test");
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("putus")));
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("pemain yang beridentiti tetapi tanpa nama samaran masih ditawarkan borang menyertai", async () => {
  onlineIdentity();
  await act(async () => root.render(<PapanPendahulu />));
  expect(host.querySelector("form")).not.toBeNull();
  act(() => root.unmount());
  root = createRoot(host);
  localStorage.setItem(KUNCI_NAMA, "Aina");
  await act(async () => root.render(<PapanPendahulu />));
  expect(host.querySelector("form")).toBeNull();
});
