import { describe, expect, it } from "vitest";
import { distinctReceiverName } from "./receiver-display";

describe("distinctReceiverName", () => {
  it("menyembunyikan nama yang sama walaupun huruf dan ruang berbeza", () => {
    expect(distinctReceiverName("Pusat Industri Timur", "  PUSAT Industri Timur ")).toBeNull();
  });

  it("mengekalkan nama asal bagi penerima berbeza atau premis yang tidak diketahui", () => {
    expect(distinctReceiverName("Bengkel Motor Raju", "Raju")).toBe("Raju");
    expect(distinctReceiverName(undefined, "Raju")).toBe("Raju");
  });
});
