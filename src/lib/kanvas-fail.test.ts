import { describe, expect, it } from "vitest";
import { kanvasKeFail } from "./kanvas-fail";

const kanvas = (url: string) => ({ toDataURL: () => url }) as unknown as HTMLCanvasElement;

describe("kanvas kepada fail", () => {
  it("memulangkan fail JPEG serta-merta dengan bait yang sama", async () => {
    const f = kanvasKeFail(kanvas(`data:image/jpeg;base64,${btoa("\xff\xd8abc")}`), "a.jpg");
    expect([f?.name, f?.type, f?.size]).toEqual(["a.jpg", "image/jpeg", 5]);
  });
  it("kanvas kosong atau tanpa sokongan JPEG tidak memberi fail rosak", () => {
    expect(kanvasKeFail(kanvas("data:,"), "a.jpg")).toBeNull();
    expect(kanvasKeFail(kanvas("data:image/png;base64,AAAA"), "a.jpg")).toBeNull();
  });
});
