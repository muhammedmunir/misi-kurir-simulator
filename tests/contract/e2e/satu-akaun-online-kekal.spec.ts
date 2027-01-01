/**
 * E2E satu akaun: kemajuan solo masuk ke online, pembelian online kembali ke solo, dan penghantaran solo masuk papan
 * hanya selepas pemain menyertainya. Ditulis oleh perancang. Berjalan selepas ujian papan kosong (susunan abjad).
 */
import { type Page, expect, test } from "@playwright/test";

const stor = (page: Page) =>
  page.evaluate(async () => {
    const { useGameStateStore } = await import("/src/store/gamestate.ts" as string);
    const { player, vehicles } = useGameStateStore.getState();
    return {
      wang: player.money as number,
      tahap: player.level as number,
      hasil: (player.hasilSerahan ?? 0) as number,
      milik: vehicles.filter((v: { owned: boolean }) => v.owned).map((v: { id: string }) => v.id) as string[],
    };
  });
const siap = (page: Page) =>
  expect.poll(() => page.evaluate(() => document.documentElement.dataset.dunia), { timeout: 60_000 }).toBe("siap");
const keMenu = async (page: Page) => {
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await expect(page.getByRole("button", { name: /Teruskan/ })).toBeVisible();
};

/** Satu penghantaran prabayar sebenar: imbas, muat, naikkan, parkir, ambil dan serahkan. */
async function hantarSatu(page: Page) {
  const state = () => page.evaluate(() => window.__mks?.state());
  await page.evaluate(() => window.__mks?.goTo("zone-pickup-1"));
  await expect.poll(async () => (await state())?.actionLabel).toBe("BUKA GUDANG");
  await page.keyboard.press("KeyE");
  await page.getByRole("button", { name: "Imbas", exact: true }).first().click();
  await page.getByRole("button", { name: "Muat", exact: true }).first().click();
  await page.getByRole("button", { name: "Bertolak (1 parsel)" }).click();
  const alamat = (await state())?.cargo[0]?.target ?? "";
  await page.evaluate(() => window.__mks?.goToMotor());
  await expect.poll(async () => (await state())?.nearbyZoneId).toBeNull();
  await page.keyboard.press("KeyE");
  await expect.poll(async () => (await state())?.carry).toEqual([]);
  await page.evaluate((id) => window.__mks?.parkAt(id), alamat);
  await page.keyboard.press("KeyE");
  await expect.poll(async () => (await state())?.carry.length).toBe(1);
  await page.evaluate((id) => {
    window.__mks?.goTo(id);
    window.__mks?.setNextCustomer("home");
  }, alamat);
  await expect.poll(async () => (await state())?.nearbyZoneId).toBe(alamat);
  await page.keyboard.press("KeyE");
  await page.getByRole("button", { name: "Ambil bukti" }).click();
  await page.getByRole("button", { name: "Serahkan parsel" }).click();
}

test("satu akaun: solo, papan pendahulu dan bilik online berkongsi kemajuan", async ({ page }) => {
  test.setTimeout(240_000);
  page.setDefaultTimeout(30_000);
  // Parsel prabayar ke alamat yang sama setiap kali.
  await page.addInitScript(() => {
    // Nilai hampir tetap: nilai yang sama tepat memberi setiap bahan three.js ID yang sama, lalu bahannya tertukar.
    let n = 0;
    Math.random = () => {
      n = (n + 1) % 1e6;
      return 0.95 + n * 1e-9;
    };
  });
  const permintaan: string[] = [];
  page.on("request", (r) => r.method() === "POST" && permintaan.push(new URL(r.url()).pathname));
  await page.goto("/?touch=0");
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Aina Solo");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await page.getByRole("button", { name: "Main bersendirian" }).click();
  await siap(page);
  await page.evaluate(() => {
    window.__mks?.kurierLama(20);
    window.__mks?.setMoney(5_000);
    window.__mks?.goTo("zone-pickup-1");
    window.__mks?.beliKenderaan("gen-2-matic");
  });
  const awal = await stor(page);
  expect(awal.milik).toEqual(["basikal", "gen-2-matic"]);
  await keMenu(page);

  await page.getByRole("button", { name: "Papan pendahulu" }).click();
  await page.getByRole("button", { name: "Solo", exact: true }).click();
  await expect(page.getByText(/Tempat pertama masih kosong/)).toBeVisible();
  expect(permintaan, "pemain solo tidak menghantar kemajuan sebelum menyertai").not.toContain("/pemain/selaras");
  await page.getByRole("button", { name: "Sertai papan" }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await page.getByLabel("Nama samaran").fill("Aina");
  const jawapan = page.waitForResponse((r) => r.url().endsWith("/pemain/selaras"));
  await page.getByRole("button", { name: "Sertai papan" }).click();
  expect(await (await jawapan).json()).toMatchObject({
    money: awal.wang,
    vehicles: expect.arrayContaining(awal.milik),
  });
  await expect(page.getByRole("button", { name: "Sertai papan" })).toHaveCount(0);
  await page.getByRole("button", { name: "Kembali" }).click();

  await page.getByRole("button", { name: /Teruskan/ }).click();
  await siap(page);
  await hantarSatu(page);
  await expect.poll(async () => (await stor(page)).hasil).toBeGreaterThan(0);
  const solo = await stor(page);
  await keMenu(page);

  await page.getByRole("button", { name: "Papan pendahulu" }).click();
  await page.getByRole("button", { name: "Solo", exact: true }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "Aina (anda)" })).toContainText("1 penghantaran");
  await expect(page.getByRole("listitem").filter({ hasText: "Aina" })).toContainText(`RM${solo.hasil.toFixed(2)}`);
  await page.getByRole("button", { name: "Kembali" }).click();

  await page.getByRole("button", { name: /Main bersama/ }).click();
  await page.getByRole("button", { name: "Cipta bilik" }).click();
  const kenderaan = page.getByRole("radiogroup", { name: "Kenderaan" }).getByRole("radio");
  await expect(kenderaan).toHaveCount(2, { timeout: 20_000 });
  const dompet = page.locator(".online-lobby__dompet strong");
  const angka = async () => Number((await dompet.textContent())?.replace(/[^\d.]/g, ""));
  expect(await angka()).toBeCloseTo(solo.wang, 2);
  const beli = page
    .getByRole("button", { name: /^Beli / })
    .and(page.locator(":enabled"))
    .first();
  await beli.click();
  await expect(kenderaan).toHaveCount(3);
  const baki = await angka();
  expect(baki).toBeLessThan(solo.wang);
  await page.getByRole("button", { name: "Keluar bilik" }).click();
  await page.getByRole("button", { name: "Kembali" }).click();

  await page.getByRole("button", { name: /Teruskan/ }).click();
  await siap(page);
  await expect.poll(async () => (await stor(page)).wang).toBeCloseTo(baki, 2);
  expect((await stor(page)).milik).toHaveLength(3);

  // Permainan Baru yang disahkan bermula dari kosong, dan akaun tidak membawa balik kemajuan lama.
  await keMenu(page);
  await page.getByRole("button", { name: /^Profil: / }).click();
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Aina Baru");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("termasuk dalam main bersama");
  const kosong = page.waitForResponse(
    (r) => r.url().endsWith("/pemain/selaras") && r.request().postData()?.includes('"ganti":true') === true,
  );
  await page.getByRole("button", { name: "Ganti dan mula" }).click();
  const bersendirian = page.getByRole("button", { name: "Main bersendirian" });
  await bersendirian.or(page.locator("[data-bermain]")).first().waitFor();
  if (await bersendirian.isVisible()) await bersendirian.click();
  await siap(page);
  expect(await (await kosong).json()).toMatchObject({ money: 500, xp: 0, vehicles: ["basikal"] });
  await expect.poll(async () => (await stor(page)).tahap).toBe(1);
  expect(await stor(page)).toMatchObject({ wang: 500, milik: ["basikal"] });
});
