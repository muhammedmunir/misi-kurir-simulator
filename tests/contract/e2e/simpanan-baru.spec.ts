/**
 * E2E Pelan 052b — simpanan solo tidak hilang tanpa kebenaran. Ditulis oleh perancang. Pelaksana TIDAK boleh menyunting.
 *
 * UI yang dituntut:
 * - "Mula Misi" dalam Permainan Baru, apabila simpanan atau permainan dalam memori wujud: `alertdialog` bernama
 *   "Ganti permainan lama?" yang menyebut nama kurier lama, dengan butang "Batal" (fokus awal) dan "Ganti dan mula".
 *   Tiada simpanan: permainan bermula terus, tanpa dialog (dituntut oleh semua E2E lain).
 * - Menu utama selepas bermain: satu "Teruskan" (Permainan Baru berada di Profil); tiada "Muat / Simpan" atau "Mula Misi".
 * - "Menu" dalam permainan solo menyimpan permainan.
 */
import { type Page, expect, test } from "@playwright/test";

// biome-ignore lint/suspicious/noExplicitAny: objek dev dan three.js
type Any = any;

const dialog = (page: Page) => page.getByRole("alertdialog", { name: "Ganti permainan lama?" });
const world = async (page: Page) => {
  await expect(page.locator("canvas[data-engine]")).toBeVisible({ timeout: 30_000 });
  await expect
    .poll(() => page.evaluate(() => (window as Any).__mks?.renderInfo()?.calls ?? 0), { timeout: 60_000 })
    .toBeGreaterThan(0);
};

/** Menu menawarkan Permainan Baru kepada pemain pertama kali; selepas ada simpanan, ia berada di Profil. */
async function fill(page: Page, name: string) {
  const profil = page.getByRole("button", { name: /^Profil: / });
  await expect(profil).toBeVisible({ timeout: 60_000 });
  // Butang utama menunggu simpanan dibaca sebelum menawarkan salah satu.
  const teruskan = page.getByRole("button", { name: /Teruskan/ });
  const baru = page.getByRole("button", { name: /Permainan Baru/ });
  await expect(teruskan.or(baru).first()).toBeVisible({ timeout: 30_000 });
  if (await teruskan.isVisible()) await profil.click();
  await baru.click();
  await page.getByPlaceholder("Nama kurier...").fill(name);
  await page.getByRole("button", { name: "Mula Misi" }).click();
}

/** Simpanan sebenar dalam IndexedDB, bukan keadaan dalam memori. */
const saved = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<{ name: string; money: number; cargo: number } | null>((resolve, reject) => {
        const open = indexedDB.open("misikurir-db");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const get = db.transaction("saves").objectStore("saves").get("current");
          get.onerror = () => reject(get.error);
          get.onsuccess = () => {
            const data = get.result?.data;
            db.close();
            resolve(
              data ? { name: data.player.name, money: data.player.money, cargo: data.session.cargo.length } : null,
            );
          };
        };
      }),
  );

const addMoney = (page: Page, amount: number) =>
  page.evaluate(async (value) => {
    const path = "/src/store/gamestate.ts";
    (await import(/* @vite-ignore */ path)).useGameStateStore.getState().addMoney(value);
  }, amount);

const memory = (page: Page) =>
  page.evaluate(async () => {
    const [game, delivery] = ["/src/store/gamestate.ts", "/src/store/delivery.ts"];
    const { useGameStateStore } = await import(/* @vite-ignore */ game);
    const { useDeliveryStore } = await import(/* @vite-ignore */ delivery);
    const { player } = useGameStateStore.getState();
    return { name: player?.name, money: player?.money, cargo: useDeliveryStore.getState().session.cargo.length };
  });

async function aliWithSave(page: Page, isMobile: boolean) {
  await page.goto(`/?touch=${isMobile ? 1 : 0}`);
  await fill(page, "Ali");
  await world(page);
  await page.evaluate(() => (window as Any).__mks.prepareCarry(1));
  await addMoney(page, 77);
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await expect.poll(() => saved(page)).toMatchObject({ name: "Ali", cargo: 1 });
}

test("Permainan Baru bertanya sebelum menindih; Batal dan Escape mengekalkan simpanan", async ({
  page,
  isMobile,
}, info) => {
  await aliWithSave(page, isMobile);
  await page.reload();
  const before = await saved(page);
  await fill(page, "Budi");
  await expect(dialog(page)).toBeVisible();
  await expect(dialog(page)).toContainText("Ali");
  await expect(page.locator("[data-bermain]"), "permainan belum bermula").toHaveCount(0);
  const cancel = dialog(page).getByRole("button", { name: "Batal" });
  await expect(cancel).toBeFocused();
  for (const name of ["Batal", "Ganti dan mula"]) {
    const button = dialog(page).getByRole("button", { name });
    await expect(button).toBeInViewport({ ratio: 1 });
    expect((await button.boundingBox())?.height ?? 0, `${name}: kawasan sentuh`).toBeGreaterThanOrEqual(44);
  }
  // Tab tidak keluar ke borang di belakang dialog.
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press("Tab");
    // <dialog> asli membenarkan fokus singgah ke bar pelayar (activeElement = body); itu dibenarkan.
    const behind = await page.evaluate(() => {
      const active = document.activeElement;
      return !!active && active !== document.body && !active.closest('[role="alertdialog"]');
    });
    expect(behind, "fokus di belakang dialog").toBe(false);
  }
  await page.screenshot({ path: info.outputPath("ganti-permainan.png") });
  await cancel.click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(page.getByPlaceholder("Nama kurier...")).toHaveValue("Budi");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await expect(dialog(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toHaveCount(0);
  await expect(page.locator("[data-bermain]"), "permainan belum bermula").toHaveCount(0);
  expect(await saved(page)).toEqual(before);
  await page.getByRole("button", { name: /Kembali/ }).click();
  const teruskan = page.getByRole("button", { name: /Teruskan/ });
  const profil = page.getByRole("heading", { name: "Profil" });
  await teruskan.or(profil).first().waitFor();
  if (await profil.isVisible()) await page.getByRole("button", { name: /Kembali/ }).click();
  await teruskan.click();
  await world(page);
  expect(await memory(page)).toEqual(before);
});

test("dialog muat sepenuhnya pada telefon landskap 823×309", async ({ page, isMobile }) => {
  await aliWithSave(page, isMobile);
  await page.setViewportSize({ width: 823, height: 309 });
  await page.reload();
  await fill(page, "Budi");
  await expect(dialog(page)).toBeInViewport({ ratio: 1 });
});

test("Ganti dan mula: kurier baharu tanpa wang atau parsel lama, termasuk dari permainan dalam memori", async ({
  page,
  isMobile,
}) => {
  await aliWithSave(page, isMobile);
  await fill(page, "Budi");
  await dialog(page).getByRole("button", { name: "Ganti dan mula" }).click();
  await world(page);
  expect(await memory(page)).toEqual({ name: "Budi", money: 500, cargo: 0 });
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await expect.poll(() => saved(page)).toEqual({ name: "Budi", money: 500, cargo: 0 });
});

test("Menu menyimpan permainan, dan menu utama hanya menawarkan Teruskan; Permainan Baru di Profil", async ({
  page,
  isMobile,
}) => {
  await page.goto(`/?touch=${isMobile ? 1 : 0}`);
  await fill(page, "Ali");
  await world(page);
  await addMoney(page, 123);
  await page.getByRole("button", { name: /Menu/ }).first().click();
  await expect(page.getByRole("button", { name: /Teruskan/ })).toHaveCount(1);
  await expect(page.getByRole("button", { name: /Permainan Baru/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Muat \/ Simpan|Mula Misi/ })).toHaveCount(0);
  await expect.poll(async () => (await saved(page))?.money).toBe(623);
  await page.reload();
  await page.getByRole("button", { name: /Teruskan/ }).click();
  await world(page);
  expect(await memory(page)).toMatchObject({ name: "Ali", money: 623 });
});

test("online: pemain baharu yang lebih dekat tidak membina semula watak sedia ada", async ({ page }) => {
  await page.addInitScript(() => {
    const roots = new Set<unknown>();
    (window as Any).__kontrakRoots = roots;
    (window as Any).__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
      supportsFiber: true,
      renderers: new Map(),
      inject: () => 1,
      onCommitFiberRoot: (_id: number, root: unknown) => roots.add(root),
      onCommitFiberUnmount: () => {},
      onPostCommitFiberRoot: () => {},
      checkDCE: () => {},
    };
  });
  await page.goto("/");
  await expect.poll(() => page.evaluate(() => "__mks" in window)).toBe(true);
  await page.evaluate(() => (window as Any).__mks.onlineDemo(7, "kaki"));
  const bodies = () =>
    page.evaluate(() => {
      const ids: Record<string, string> = {};
      for (const root of (window as Any).__kontrakRoots) {
        const scene = root.containerInfo?.getState?.().scene;
        for (let i = 1; i < 8; i++) {
          const group = scene?.getObjectByName(`pemain-demo-${i}`);
          const body = group?.visible && group.getObjectByName("body-mesh");
          if (body) ids[i] = body.uuid;
        }
      }
      return ids;
    });
  const at = async (z: number, expected: string[]) => {
    await page.evaluate(async (value) => {
      const path = "/src/components/3d/player/world-state.ts";
      (await import(/* @vite-ignore */ path)).playerState.getPosition().z = value;
    }, z);
    await expect.poll(async () => Object.keys(await bodies()), { timeout: 40_000 }).toEqual(expected);
    await page.waitForTimeout(1000);
    return bodies();
  };
  await at(0, ["1", "2", "3"]);
  const before = await at(44, ["3", "4", "5"]);
  const after = await at(60, ["4", "5", "6"]);
  expect([after[4], after[5]], "Demo 4 dan 5 kekal model yang sama").toEqual([before[4], before[5]]);

  // Halaman tersekat lebih lama daripada REMOVE_AFTER_MS: pemain lain hilang seketika, tetapi model mereka disimpan.
  await page.evaluate(() => {
    const start = performance.now();
    while (performance.now() - start < 5000);
  });
  await page.waitForTimeout(1000);
  await expect.poll(bodies, { timeout: 20_000 }).toEqual(after);
});
