import { type Page, expect, test } from "@playwright/test";
import type * as Tempat from "../../src/malam/tempat";
import type * as Stor from "../../src/store/gamestate";

const state = (page: Page) => page.evaluate(() => window.__mks?.state());

test("cerita pelanggan: mesej dibuka, kiriman diambil di pintu dan sampai kepada jirannya", async ({
  page,
  isMobile,
}) => {
  test.setTimeout(120_000);
  page.setDefaultTimeout(20_000);
  await page.goto(isMobile ? "/?touch=1" : "/?touch=0");
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Posmen");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.dataset.dunia), { timeout: 60_000 })
    .toBe("siap");
  const tindakan = async (label: string) => {
    await expect.poll(async () => (await state(page))?.actionLabel).toBe(label);
    if (isMobile) await page.getByRole("button", { name: label, exact: true }).tap();
    else await page.keyboard.press("KeyE");
  };

  await expect(page.getByRole("button", { name: /^Mesej/ })).toHaveCount(0);
  await page.evaluate(async () => {
    const modul: typeof Stor = await import("/src/store/gamestate.ts" as string);
    modul.useGameStateStore.setState((s) => ({
      career: { ...s.career, langganan: { "zone-delivery-1": 8 }, cerita: { "zone-delivery-1": 1 } },
    }));
  });
  // Pada telefon, dua app atau lebih berkumpul di bawah satu butang; Mesej yang bersendirian kekal di bar.
  const butangMesej = page.getByRole("button", { name: /^Mesej/ });
  const telefon = page.getByRole("button", { name: "Telefon", exact: true });
  await expect(butangMesej.or(telefon).first()).toBeVisible();
  if (await telefon.isVisible()) await telefon.tap();
  await butangMesej.click();
  const mesej = page.getByRole("region", { name: "Mak Minah" });
  await expect(mesej).toContainText("Bubur ayam untuk Hafiz di Rumah Pak Abu");
  const terima = mesej.getByRole("button", { name: "Boleh, saya datang ambil" });
  await expect(terima).toBeInViewport({ ratio: 1 });
  await terima.click();
  await expect(page.getByRole("button", { name: /^Mesej/ })).toHaveCount(0);
  await expect(page.getByText("Ambil kiriman Mak Minah")).toBeVisible();

  // Teleport ujian mengosongkan tempat tujuan, jadi ia dipulangkan selepas berpindah.
  await page.evaluate(async () => {
    const { useTempat }: typeof Tempat = await import("/src/malam/tempat.ts" as string);
    const { kiriman, tuju } = useTempat.getState();
    window.__mks?.goTo("zone-delivery-1");
    useTempat.setState({ kiriman, tuju });
  });
  await tindakan("AMBIL KIRIMAN");
  const wang = (await state(page))?.money ?? 0;
  await mesej.getByRole("button", { name: /^Ambil kiriman/ }).click();
  await expect(page.getByText("Kiriman pelanggan")).toBeVisible();
  expect((await state(page))?.cargo[0]?.target).toBe("zone-delivery-4");

  await page.evaluate(() => window.__mks?.goTo("zone-delivery-4"));
  await tindakan("SERAH PARSEL");
  const serah = page.getByRole("dialog", { name: "Panel Serah Terima" });
  await serah.getByRole("button", { name: "Ambil bukti" }).click();
  await serah.getByRole("button", { name: "Serahkan parsel" }).click();
  await expect(page.getByText(/Hafiz: “Mak Minah memang/)).toBeVisible();
  await expect.poll(async () => (await state(page))?.money ?? 0).toBeGreaterThanOrEqual(wang + 12);
  expect(await state(page)).toMatchObject({ phase: "idle", cargo: [] });
});
