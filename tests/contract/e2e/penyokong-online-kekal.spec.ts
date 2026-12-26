/** E2E: kod penyokong dari skrin Sokong, webhook sumbangan dan papan pemuka hingga corak topi Hati. */
import { expect, test } from "@playwright/test";

const PELAYAN = process.env.MKS_KEKAL_URL ?? "http://127.0.0.1:8788";

test("sumbangan yang membawa kod membuka corak topi Hati, dan pemilik mengurus kod", async ({ page, context }) => {
  test.setTimeout(90_000);
  await page.goto("/?touch=0");
  await page.getByRole("button", { name: "Sokong permainan ini" }).click();
  const skrin = page.getByRole("region", { name: "Sokong" });
  const kod = (await skrin.getByText(/^SK-/).textContent()) ?? "";
  expect(kod).toMatch(/^SK-\w{4}-\w{4}$/);
  await expect(skrin.getByRole("link", { name: "Salin kod dan buka SociaBuzz" })).toHaveAttribute(
    "href",
    "https://contoh.test/sokong",
  );
  await skrin.getByRole("button", { name: "Semak kod" }).click();
  await expect(skrin.getByRole("status")).toContainText("belum diterima");

  const pemilik = await context.newPage();
  await pemilik.goto(`${PELAYAN}/pemilik`);
  await pemilik.getByLabel("Kunci pemilik").fill("kunci-ujian-tempatan");
  await pemilik.getByRole("button", { name: "Buka papan pemuka" }).click();
  await pemilik.getByRole("link", { name: "Penyokong" }).click();
  const alamat = pemilik.getByLabel("Alamat webhook");
  // Ringkasan dimuat selepas kunci diterima.
  await expect(alamat).toHaveValue(/\/sumbangan\//, { timeout: 15_000 });
  const webhook = await alamat.inputValue();
  expect(webhook.startsWith(`${PELAYAN}/sumbangan/`)).toBe(true);

  const hantar = await context.request.post(webhook, {
    data: { supporter: "Nama Rahsia", message: `Teruskan!\n${kod.toLowerCase()}` },
  });
  expect(hantar.status()).toBe(200);
  await pemilik.getByRole("button", { name: "Muat semula" }).click();
  await expect(pemilik.getByRole("row", { name: new RegExp(kod) })).toHaveCount(1);
  await expect(pemilik.locator("#webhookapa")).toContainText("Makluman terakhir diterima");
  await expect(pemilik.locator("body")).not.toContainText("Nama Rahsia");

  await pemilik.getByLabel("Kod penyokong").fill("salah");
  await pemilik.getByRole("button", { name: "Tambah kod" }).click();
  await expect(pemilik.getByRole("status")).toContainText("Kod tidak sah");
  await pemilik.getByLabel("Kod penyokong").fill("sk aaaa bbbb");
  await pemilik.getByRole("button", { name: "Tambah kod" }).click();
  const tambahan = pemilik.getByRole("row", { name: /SK-AAAA-BBBB/ });
  await expect(tambahan).toHaveCount(1);
  await tambahan.getByRole("button").click();
  await tambahan.getByRole("button").click();
  await expect(tambahan).toHaveCount(0);

  await page.bringToFront();
  await skrin.getByRole("button", { name: "Semak kod" }).click();
  await expect(skrin.getByRole("status")).toContainText("Terima kasih");
  await skrin.getByRole("button", { name: "Kembali" }).click();
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Penyokong Ujian");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await page.getByRole("button", { name: "Main bersendirian" }).click();
  const milik = () =>
    page.evaluate(async (fail) => {
      const { useGameStateStore } = await import(fail);
      return useGameStateStore.getState().player?.topi?.milik ?? [];
    }, "/src/store/gamestate.ts");
  await expect.poll(milik, { timeout: 60_000 }).toEqual(["corak:hati"]);
});
