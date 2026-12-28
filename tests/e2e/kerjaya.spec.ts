import { type Page, expect, test } from "@playwright/test";
import type { Player } from "../../src/types/game";

const desk = "zone-pickup-1";

const state = (page: Page) => page.evaluate(() => window.__mks?.state());

async function ready(page: Page) {
  await expect(page.locator("canvas[data-engine]")).toBeVisible({ timeout: 15_000 });
  await page.waitForFunction(() => (window.__mks?.renderInfo()?.calls ?? 0) > 0);
}

async function startNewGame(page: Page, name: string, isMobile: boolean) {
  // Gunakan alamat yang boleh menerima paket; zon industri pertama sentiasa tiada penerima.
  await page.addInitScript(() => {
    // Nilai hampir tetap: nilai yang sama tepat memberi setiap bahan three.js ID yang sama, lalu bahannya tertukar.
    let n = 0;
    Math.random = () => {
      n = (n + 1) % 1e6;
      return 0.62 + n * 1e-9;
    };
  });
  await page.goto(isMobile ? "/?touch=1" : "/");
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill(name);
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
 * - Absent + jiran: klik "Tinggal pada jiran" (serahan terus, tiada bukti).
 * - Absent tanpa jiran: klik "Penerima tiada".
 * - Refuse: klik "Pelanggan menolak".
 * - Home/neighbour: kutip COD (jika ada), ambil bukti, sahkan.
 */
async function completeHandover(page: Page, packet: { cod: number }) {
  await expect(page.locator("dialog:has-text('Serah Terima')")).toBeVisible({ timeout: 10_000 });

  // Absent mood
  if (
    await page
      .locator("dialog:has-text('Tiada orang menjawab')")
      .isVisible({ timeout: 2_000 })
      .catch(() => false)
  ) {
    const titipBtn = page.getByRole("button", { name: "Tinggal pada jiran" });
    if (await titipBtn.isVisible({ timeout: 1_000 }).catch(() => false)) {
      await titipBtn.click();
    } else {
      await page.getByRole("button", { name: "Penerima tiada" }).click();
    }
    return;
  }

  // Refuse mood
  if (
    await page
      .locator("dialog:has-text('Pelanggan menolak parsel')")
      .isVisible({ timeout: 1_000 })
      .catch(() => false)
  ) {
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
  await page.getByRole("button", { name: "Bertolak (1 parsel)" }).click();
}

async function readPlayer(page: Page) {
  const player = await page.evaluate(() => {
    const snapshot = window.__mks?.store?.getState() as { player: Player | null } | undefined;
    return snapshot?.player;
  });
  if (!player) throw new Error("Pemain ujian tiada");
  return player;
}

/** Tunggu simpanan IDB selesai (status paket dalam simpanan = delivered). */
async function waitForSave(page: Page, packetId: string) {
  await expect
    .poll(
      () =>
        page.evaluate(async (id) => {
          const db = await new Promise<IDBDatabase>((resolve, reject) => {
            const open = indexedDB.open("misikurir-db", 2);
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

test("bar XP dan nilai reputasi berubah selepas serahan", async ({ page, isMobile }) => {
  await startNewGame(page, "Ujian Kerjaya", isMobile);
  await page.evaluate(() => {
    const store = window.__mks?.store?.getState() as
      | { updatePlayer: (updater: () => Partial<Player>) => void }
      | undefined;
    if (!store) throw new Error("Stor pemain ujian tiada");
    store.updatePlayer(() => ({ reputation: 19 }));
  });
  const reputation = page.locator(".hud-top__reputation");
  const firstStar = reputation.locator("span").first();
  await expect(reputation).toHaveAttribute("aria-label", "Reputasi 19 daripada 100");
  await expect(firstStar).toHaveCSS("text-shadow", "none");

  await warehouseDispatch(page, isMobile);

  const before = await state(page);
  const packet = before?.cargo[0];
  expect(packet?.status).toBe("out_for_delivery");
  if (!packet) throw new Error("Paket tiada");

  await page.evaluate((target) => {
    window.__mks?.goTo(target);
    window.__mks?.setNextCustomer("home");
  }, packet.target);
  await act(page, isMobile, "SERAH PARSEL");
  await expect.poll(() => page.evaluate(() => window.__mks?.cameraInfo()?.fov)).toBe(60);
  await completeHandover(page, packet);

  await completeDeliveryAndCloseManifest(page, isMobile);

  const after = await state(page);
  expect(after?.money).toBeGreaterThan(before?.money ?? 0);

  const player = await readPlayer(page);
  expect(player.xp).toBeGreaterThan(0);
  expect(player.reputation).toBe(21);
  await expect(page.locator(".hud-top__xp")).toHaveAttribute(
    "aria-label",
    `XP ${player.xp} daripada ${player.xpToNext}`,
  );
  await expect
    .poll(async () => {
      const fill = await page.locator(".hud-top__xp > div").boundingBox();
      return fill?.width ?? 0;
    })
    .toBeGreaterThan(0);
  await expect(reputation).toHaveAttribute("aria-label", "Reputasi 21 daripada 100");
  await expect(firstStar).toHaveCSS("color", "rgb(255, 194, 26)");
  await expect(reputation.locator("span").nth(1)).toHaveCSS("text-shadow", "none");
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
  await act(page, isMobile, "SERAH PARSEL");
  await completeHandover(page, packet);

  await expect(page.getByText("Naik ke Lv.2")).toBeVisible({ timeout: 5_000 });

  await completeDeliveryAndCloseManifest(page, isMobile);

  await expect(page.getByText("Naik ke Lv.2")).not.toBeVisible({ timeout: 10_000 });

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
  await act(page, isMobile, "SERAH PARSEL");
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
