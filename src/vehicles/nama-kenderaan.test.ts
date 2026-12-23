import { expect, it } from "vitest";
import { namaKenderaan, sebutKenderaan } from "./catalog";

it("notis menyebut kenderaan yang dipandu, termasuk di awal ayat", () => {
  expect(namaKenderaan("van-kargo")).toBe("van");
  expect(sebutKenderaan("Motor diparkir dalam kotak", "van-kargo")).toBe("Van diparkir dalam kotak");
  expect(sebutKenderaan("Parsel diletak dalam motor", "lori-kargo")).toBe("Parsel diletak dalam lori");
});

it("nama tempat kekal", () => {
  expect(sebutKenderaan("Parkir di Bengkel Motor Raju", "van-kargo")).toBe("Parkir di Bengkel Motor Raju");
});
