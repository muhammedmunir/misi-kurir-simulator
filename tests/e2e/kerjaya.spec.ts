import { type Page, expect, test } from "@playwright/test";

const desk = "zone-pickup-1";

const state = (page: Page) => page.evaluate(() => window.__mks?.state());

async function ready(page: Page) {
  await expect(page.locator("canvas[data-engine]")).toBeVisible({ timeout: 15_000 });
  await page.waitForFunction(() => (window.__mks?.renderInfo()?.calls ?? 0) > 0);
}

async function startNewGame(page: Page, name: string, isMobile: boolean) {
  await page.goto(isMobile ? "/?touch=1" : "/");
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurir...").fill(name);
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await ready(page);
}

async function continueAfterReload(page: Page) {
  const continueBtn = page.getByRole("button", { name: /Teruskan/ });
  await expect(continueBtn).toBeVisible({ timeout: 10_000 });
  await continueBtn.click();
  await ready(page);
}

async function act(page: Page, isMobile: boolean, label: string) {
  await expect.poll(async () => (await state(page))?.actionLabel, { timeout: 15_000 }).toBe(label);
  if (isMobile) await page.getByRole("button", { name: label, exact: true }).click();
  else await page.keyboard.press("KeyE");
}

/**
 * Selesaikan aliran serah terima yang aktif.
 * - Absent + jiran: klik "Titip pada jiran" (serahan terus, tiada bukti).
 * - Absent tanpa jiran: klik "Penerima tiada".
 * - Refuse: klik "Pelanggan menolak".
 * - Home/neighbour: kutip COD (jika ada), ambil bukti, sahkan.
 */
async function completeHandover(page: Page, packet: { cod: number }) {
  await expect(page.locator("dialog:has-text('Serah Terima')")).toBeVisible({ timeout: 10_000 });

  // Absent mood
  if (await page.locator("dialog:has-text('Tiada orang di rumah')").isVisible({ timeout: 2_000 }).catch(() => false)) {
    const titipBtn = page.getByRole("button", { name: "Titip pada jiran" });
    if (await titipBtn.isVisible({ timeout: 1_000 }).catch(() => false)) {
      await titipBtn.click();
    } else {
      await page.getByRole("button", { name: "Penerima tiada" }).click();
    }
    return;
  }

  // Refuse mood
  if (await page.locator("dialog:has-text('Pelanggan menolak paket')").isVisible({ timeout: 1_000 }).catch(() => false)) {
    await page.getByRole("button", { name: "Pelanggan menolak" }).click();
    return;
  }

  // Home / neighbour mood
  if (packet.cod > 0) {
    const note = packet.cod <= 20 ? 20 : packet.cod <= 50 ? 50 : 100;
    const expectedChange = Math.round((note - packet.cod) * 100) / 100;
    const changeBtn = page.getByRole("button", { name: `Baki ${expectedChange.toFixed(2)}` });
    await expect(changeBtn).toBeVisible({ timeout: 5_000 });
    await changeBtn.click();
  }

  await page.getByRole("button", { name: "Ambil bukti" }).click();
  const confirm = page.getByRole("button", { name: /Serahkan/ });
  await expect(confirm).toBeEnabled({ timeout: 5_000 });
  await confirm.click();
}

async function completeDeliveryAndCloseManifest(page: Page, isMobile: boolean) {
  await page.evaluate((zone) => window.__mks?.goTo(zone), desk);
  await act(page, isMobile, "TUTUP MANIFEST");
  await page.getByRole("button", { name: "Manifest baharu" }).click();
}

async function warehouseDispatch(page: Page, isMobile: boolean) {
  await page.evaluate((zone) => window.__mks?.goTo(zone), desk);
  await act(page, isMobile, "BUKA GUDANG");
  await page.getByRole("button", { name: "Imbas", exact: true }).first().click();
  await page.getByRole("button", { name: "Muat", exact: true }).first().click();
  await page.getByRole("button", { name: "Berangkat (1 paket)" }).click();
}

async function readPlayer(page: Page) {
  return page.evaluate(() => window.__mks?.store?.getState?.()?.player);
}

/** Tunggu simpanan IDB selesai (status paket dalam simpanan = delivered). */
async function waitForSave(page: Page, packetId: string) {
  await expect
    .poll(
      () =>
        page.evaluate(async (id) => {
          const db = await new Promise<IDBDatabase>((resolve, reject) => {
            const open = indexedDB.open("misikurir-db", 1);
            open.onsuccess = () => resolve(open.result);
            open.onerror = () => reject(open.error);
          });
          try {
            return await new Promise<string | undefined>((resolve, reject) => {
              const get = db.transaction("saves").objectStore("saves").get("current");
              get.onsuccess = () =>
                resolve(get.result?.data?.session?.cargo?.find((p: { id: string }) => p.id === id)?.status);
              get.onerror = () => reject(get.error);
            });
          } finally {
            db.close();
          }
        }, packetId),
      { timeout: 10_000 },
    )
    .toBe("delivered");
}

test.describe.configure({ retries: 0 });

test("bar XP dan bintang reputasi berubah selepas serahan", async ({ page, isMobile }) => {
  await startNewGame(page, "Ujian Kerjaya", isMobile);

  await warehouseDispatch(page, isMobile);

  const before = await state(page);
  const packet = before?.cargo[0];
  expect(packet?.status).toBe("out_for_delivery");
  if (!packet) throw new Error("Paket tiada");

  await page.evaluate((target) => {
    window.__mks?.goTo(target);
    window.__mks?.setNextCustomer("home");
  }, packet.target);
  await act(page, isMobile, "SERAH PAKET");
  await completeHandover(page, packet);

  await completeDeliveryAndCloseManifest(page, isMobile);

  const after = await state(page);
  expect(after?.money).toBeGreaterThan(before?.money ?? 0);

  const player = await readPlayer(page);
  expect(player).not.toBeNull();
  expect(player.xp).toBeGreaterThan(0);
  expect(player.reputation).toBeGreaterThan(0);
});

test("notis naik level kelihatan dan hilang", async ({ page, isMobile }) => {
  await startNewGame(page, "Ujian Naik Level", isMobile);

  await page.evaluate(() => window.__mks?.addXP(90));

  await warehouseDispatch(page, isMobile);

  const before = await state(page);
  const packet = before?.cargo[0];
  expect(packet?.status).toBe("out_for_delivery");
  if (!packet) throw new Error("Paket tiada");

  await page.evaluate((target) => {
    window.__mks?.goTo(target);
    window.__mks?.setNextCustomer("home");
  }, packet.target);
  await act(page, isMobile, "SERAH PAKET");
  await completeHandover(page, packet);

  await expect(page.getByText("Naik ke Lv.2")).toBeVisible({ timeout: 5_000 });

  await completeDeliveryAndCloseManifest(page, isMobile);

  await expect(page.getByText("Naik ke Lv.2")).not.toBeVisible({ timeout: 5_000 });

  const player = await readPlayer(page);
  expect(player?.level).toBe(2);
});

test("muat semula → level, XP dan reputasi kekal, tiada notis naik level", async ({ page, isMobile }) => {
  await startNewGame(page, "Ujian Muat Semula", isMobile);

  await page.evaluate(() => window.__mks?.addXP(150));

  await warehouseDispatch(page, isMobile);

  const before = await state(page);
  const packet = before?.cargo[0];
  expect(packet?.status).toBe("out_for_delivery");
  if (!packet) throw new Error("Paket tiada");

  await page.evaluate((target) => {
    window.__mks?.goTo(target);
    window.__mks?.setNextCustomer("home");
  }, packet.target);
  await act(page, isMobile, "SERAH PAKET");
  await completeHandover(page, packet);

  // Tunggu autosave selesai sebelum reload.
  await waitForSave(page, packet.id);

  const beforeReload = await readPlayer(page);

  await page.reload();
  await continueAfterReload(page);

  const afterReload = await readPlayer(page);
  expect(afterReload).toBeTruthy();
  expect(afterReload.level).toBe(beforeReload.level);
  expect(afterReload.xp).toBe(beforeReload.xp);
  expect(afterReload.reputation).toBe(beforeReload.reputation);
  expect(afterReload.money).toBe(beforeReload.money);
  expect(afterReload.totalDeliveries).toBe(beforeReload.totalDeliveries);
  expect(afterReload.successfulDeliveries).toBe(beforeReload.successfulDeliveries);

  await expect(page.getByText("Naik ke Lv")).not.toBeVisible({ timeout: 2_000 });
});
