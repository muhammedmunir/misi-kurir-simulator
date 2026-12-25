import { expect, it } from "vitest";
import { alamatSokongan } from "./sokongan";

it("pautan sokongan hanya wujud bagi alamat HTTPS yang sah", () => {
  expect(alamatSokongan("")).toBeNull();
  expect(alamatSokongan("ko-fi.com/contoh")).toBeNull();
  expect(alamatSokongan("http://ko-fi.com/contoh")).toBeNull();
  expect(alamatSokongan("javascript:alert(1)")).toBeNull();
  expect(alamatSokongan("https://ko-fi.com/contoh")).toBe("https://ko-fi.com/contoh");
});
