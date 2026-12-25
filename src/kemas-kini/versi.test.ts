/// <reference types="vite/client" />
import { APP_VERSION } from "@/feedback/store";
import { describe, expect, it } from "vitest";
import changelog from "../../CHANGELOG.md?raw";
import { SEJARAH, catatVersi, versiDibaca } from "./versi";

describe("sejarah kemas kini", () => {
  it("setiap versi dalam CHANGELOG ada catatan untuk pemain, dan versi semasa berada di atas", () => {
    const versi = [...changelog.matchAll(/^## \[(\d[^\]]*)\]/gm)].map((m) => m[1]);
    expect(SEJARAH.map((v) => v.versi)).toEqual(versi);
    expect(SEJARAH[0].versi).toBe(APP_VERSION);
  });

  it("tarikhnya sama dengan CHANGELOG dan setiap versi menerangkan sesuatu", () => {
    for (const { versi, tarikh, isi } of SEJARAH) {
      if (tarikh) expect(changelog).toContain(`## [${versi}] — ${tarikh}`);
      expect(isi.length).toBeGreaterThan(0);
    }
  });

  it("mengingati versi yang senarainya sudah dibaca", () => {
    localStorage.clear();
    expect(versiDibaca()).toBeNull();
    catatVersi("1.0.0");
    expect(versiDibaca()).toBe("1.0.0");
  });
});
