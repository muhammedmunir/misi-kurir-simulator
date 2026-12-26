import { expect, test } from "@playwright/test";

/** Satu saat WAV senyap; ujian tidak pernah menghubungi stesen sebenar. */
function wav(): Buffer {
  const n = 8000;
  const b = Buffer.alloc(44 + n, 128);
  b.write("RIFF", 0);
  b.writeUInt32LE(36 + n, 4);
  b.write("WAVEfmt ", 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(n, 24);
  b.writeUInt32LE(n, 28);
  b.writeUInt16LE(1, 32);
  b.writeUInt16LE(8, 34);
  b.write("data", 36);
  b.writeUInt32LE(n, 40);
  return b;
}

test("radio: pilih stesen di atas basikal, stesen yang gagal dilaporkan, dan turun menyorokkan butangnya", async ({
  page,
}, info) => {
  test.setTimeout(150_000);
  const diminta: string[] = [];
  await page.route(/revma\.com|streamtheworld\.com/, async (route) => {
    diminta.push(route.request().url());
    if (route.request().url().includes("BFM")) await route.abort();
    else await route.fulfill({ status: 200, contentType: "audio/wav", body: wav() });
  });
  await page.goto("/");
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Radio");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await page.waitForFunction(() => document.documentElement.dataset.dunia === "siap", null, { timeout: 90_000 });
  const butang = page.getByRole("button", { name: "Radio", exact: true });
  await expect(butang).toHaveCount(0);
  await page.evaluate("window.__mks.prepareVehicleRoute('jalan')");
  await page.evaluate("window.__mks.goToMotor()");
  await page.waitForFunction("window.__mks.state().actionLabel === 'NAIK BASIKAL'");
  if (info.project.name === "desktop-chrome") await page.keyboard.press("e");
  else await page.getByRole("button", { name: "NAIK BASIKAL" }).tap();
  await page.waitForFunction("!window.__mks.state().onFoot", null, { timeout: 20_000 });

  await butang.click();
  const panel = page.getByRole("region", { name: "Radio" });
  await expect(panel.getByRole("button", { name: /^Tutup radio/ })).toHaveAttribute("aria-pressed", "true");
  expect(diminta).toHaveLength(0);
  await panel.getByRole("button", { name: /^ERA/ }).click();
  await expect.poll(() => diminta.length).toBeGreaterThan(0);
  await panel.getByRole("button", { name: /^BFM/ }).click();
  await expect(panel.getByRole("button", { name: /^BFM/ })).toContainText("Tidak dapat disambung");
  await panel.getByRole("button", { name: "Tutup", exact: true }).click();
  await expect(panel).toHaveCount(0);

  await page.waitForFunction("/^TURUN/.test(window.__mks.state().actionLabel)");
  if (info.project.name === "desktop-chrome") await page.keyboard.press("e");
  else await page.getByRole("button", { name: /^TURUN/ }).tap();
  await expect(butang).toHaveCount(0, { timeout: 20_000 });
  await page.reload();
  expect(await page.evaluate(() => localStorage.getItem("mks-radio"))).toBe("bfm");
});
