import { describe, expect, it } from "vitest";
import { kodDaripadaPautan, pautanBilik, pautanWhatsApp } from "./pautan-bilik";

const LAMAN = "https://contoh.test/misi/?rupa=asas#x";

describe("pautan jemputan bilik", () => {
  it("pergi balik antara kod dan pautan tanpa membawa tetapan pengirim", () => {
    const url = new URL(pautanBilik("ABC234", LAMAN));
    expect([...url.searchParams]).toEqual([["bilik", "ABC234"]]);
    expect(kodDaripadaPautan(url.search)).toBe("ABC234");
  });
  it("mengabaikan kod yang tidak sah", () => {
    for (const carian of ["", "?bilik=", "?bilik=ABC", "?bilik=<script>", "?kod=ABC234"])
      expect(kodDaripadaPautan(carian)).toBeNull();
  });
  it("mengekod mesej WhatsApp", () => {
    const teks = new URL(pautanWhatsApp("ABC234", LAMAN)).searchParams.get("text");
    expect(teks).toContain("Kod bilik ABC234: https://contoh.test/");
    expect(teks?.endsWith("?bilik=ABC234")).toBe(true);
  });
});
