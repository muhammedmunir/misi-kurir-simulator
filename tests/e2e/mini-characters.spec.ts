import { expect, test } from "@playwright/test";

test("Mini Characters: gudang, ambil parsel, serah dan kredit ganjaran", async ({ page, isMobile }, testInfo) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    // Nilai hampir tetap: nilai yang sama tepat memberi setiap bahan three.js ID yang sama, lalu bahannya tertukar.
    let n = 0;
    Math.random = () => {
      n = (n + 1) % 1e6;
      return 0.95 + n * 1e-9;
    };
  });
  const miniAsset = (path: string) => page.waitForResponse((r) => r.url().endsWith(`/models/mini-characters/${path}`));
  const courier = miniAsset("character-worker.glb");
  const atlas = miniAsset("Textures/colormap.png");
  // 041b E: preload set Mini (CharacterGLB.tsx) memuat SEMUA GLB set aktif
  // sebelum halaman interaktif, jadi respons receiver berlaku sebelum
  // waitForResponse didaftar selepas goto. Daftar promise SEBELUM goto.
  const receiver = page.waitForResponse((r) => /\/mini-characters\/character-(female|male)-a\.glb$/.test(r.url()));
  await page.goto(`/?touch=${isMobile ? 1 : 0}&watak=mini`);
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Kurir Ujian");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  expect((await courier).ok()).toBe(true);
  expect((await atlas).ok()).toBe(true);
  const state = () => page.evaluate(() => window.__mks?.state());
  // Butang sentuh menyebut kenderaan sebenar; label dalaman kekal.
  const act = async (label: string, butang = label) => {
    await expect.poll(async () => (await state())?.actionLabel).toBe(label);
    if (isMobile) await page.getByRole("button", { name: butang, exact: true }).click();
    else await page.keyboard.press("KeyE");
  };
  // 041b E: pada boot sejuk (resolveInitialCharacterSet + preload 3 GLB Mini +
  // chunk lazy GameScene3D) pada Chromium headless (~1–4 FPS), RenderInfoProbe
  // belum sempat mendaftar renderer dalam lalai 5 s poll. Tunggu canvas dahulu
  // (pola kerjaya.spec.ts) dan beri masa 60 s (pola kereta.spec.ts); jangkaan
  // calls > 0 kekal — tiada assertion dilonggarkan.
  await expect(page.locator("canvas[data-engine]")).toBeVisible({ timeout: 15_000 });
  await expect
    .poll(() => page.evaluate(() => window.__mks?.renderInfo()?.calls ?? 0), { timeout: 60_000 })
    .toBeGreaterThan(0);
  const money = (await state())?.money;
  expect(typeof money).toBe("number");
  await page.evaluate(() => window.__mks?.goTo("zone-pickup-1"));
  await act("BUKA GUDANG");
  for (let i = 0; i < 2; i++) {
    await page.getByRole("button", { name: "Imbas", exact: true }).first().click();
    await page.getByRole("button", { name: "Muat", exact: true }).first().click();
  }
  await page.getByRole("button", { name: "Bertolak (2 parsel)" }).click();
  const target = (await state())?.cargo[0]?.target ?? "";
  expect(target).toBe("zone-delivery-9");
  await page.evaluate(() => window.__mks?.goToMotor());
  await act("LETAK DALAM MOTOR", "LETAK DALAM BASIKAL");
  await expect.poll(async () => (await state())?.carry).toEqual([]);
  await page.evaluate((id) => window.__mks?.parkAt(id), target);
  await act("AMBIL PARSEL");
  // Pakej UI: dua parsel ke alamat yang sama diambil dan diserahkan dalam satu lawatan.
  await expect.poll(async () => (await state())?.carry.length).toBe(2);
  await page.evaluate((id) => {
    window.__mks?.goTo(id);
    window.__mks?.setNextCustomer("home");
  }, target);
  expect((await receiver).ok()).toBe(true);
  await expect
    .poll(() => page.evaluate(() => window.__mks?.miniParcelGrip()?.maxGap ?? Number.POSITIVE_INFINITY))
    .toBeLessThan(0.01);
  await page.screenshot({ path: testInfo.outputPath("mini-bawa.png") });
  await act("SERAH PARSEL");
  await expect(page.getByRole("dialog", { name: "Panel Serah Terima" })).toBeVisible();
  await page.getByRole("button", { name: "Ambil bukti" }).click();
  await page.getByRole("button", { name: "Serahkan parsel" }).click();
  await expect.poll(async () => (await state())?.cargo.map((p) => p.status)).toEqual(["delivered", "delivered"]);
  await expect.poll(async () => ((await state())?.money ?? 0) - Number(money)).toBe(16);
  console.log(`Ganjaran Mini Characters: RM${Number((await state())?.money) - Number(money)}`);
  expect(errors).toEqual([]);
});
