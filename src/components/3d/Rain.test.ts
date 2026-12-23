import { WAREHOUSE } from "@/warehouse/warehouse-logic";
import { expect, it } from "vitest";
import { berteduh } from "./Rain";

it("hujan berhenti di bawah bumbung gudang sahaja", () => {
  const { center, depth } = WAREHOUSE;
  expect(berteduh(center.x, center.z)).toBe(true);
  expect(berteduh(center.x, center.z - depth / 2 - 0.5)).toBe(false);
});
