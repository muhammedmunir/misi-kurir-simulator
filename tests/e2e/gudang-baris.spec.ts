import { expect, test } from "@playwright/test";

/** Teks parsel terpanjang (alamat, ekspres, mudah pecah, COD) masih meninggalkan tiga baris lengkap pada telefon rendah. */
test("telefon melintang: tiga parsel lengkap kelihatan walaupun semua teksnya panjang", async ({ browser }, info) => {
  test.skip(info.project.name !== "pixel-7", "telefon sahaja");
  test.setTimeout(120_000);
  const page = await (
    await browser.newContext({ viewport: { width: 823, height: 309 }, hasTouch: true, isMobile: true })
  ).newPage();
  await page.goto("/");
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Baris");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await page.waitForFunction(() => document.documentElement.dataset.dunia === "siap", null, { timeout: 60_000 });
  await page.evaluate("window.__mks.goTo('zone-pickup-1')");
  await page.getByRole("button", { name: "BUKA GUDANG" }).click();
  const panel = page.getByRole("region", { name: "Gudang: meja isihan" });
  await expect(panel).toBeVisible();
  await page.evaluate(`Promise.all([import("/src/store/delivery.ts"), import("/src/delivery/mudah-pecah.ts")]).then(([d, m]) => {
    const { session } = d.useDeliveryStore.getState();
    let n = 0;
    const idPecah = () => { do n++; while (!m.mudahPecah({ id: "ujian-" + n })); return "ujian-" + n; };
    const inbound = session.inbound.map((p) => ({ ...p, id: idPecah(), priority: "express", paymentMethod: "cod", codAmount: 95.5, weight: 4.9 }));
    d.useDeliveryStore.setState({ session: { ...session, inbound, targets: Object.fromEntries(inbound.map((p) => [p.id, "zone-delivery-1"])) } });
  })`);
  await expect(panel.locator(".wh-row", { hasText: "Mudah pecah" })).toHaveCount(5);
  // Telefon menganjak naik semasa dibuka; ukuran hanya sah selepas ia berhenti.
  await panel.evaluate((p) => Promise.all(p.getAnimations({ subtree: true }).map((a) => a.finished)));
  const baris = await panel.evaluate((p) => {
    const had = Math.min(innerHeight, p.getBoundingClientRect().bottom);
    return [...p.querySelectorAll(".wh-row")].filter((b) => b.getBoundingClientRect().bottom <= had + 0.5).length;
  });
  expect(baris).toBeGreaterThanOrEqual(3);
});
