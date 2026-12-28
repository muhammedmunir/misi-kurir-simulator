import { type Page, expect, test } from "@playwright/test";
import type { MksState } from "../../src/dev/test-api";

const desk = "zone-pickup-1";
const state = (page: Page) => page.evaluate(() => window.__mks?.state());

async function ready(page: Page) {
  await expect(page.locator("canvas[data-engine]")).toBeVisible();
  await page.waitForFunction(() => (window.__mks?.renderInfo()?.calls ?? 0) > 0);
}

async function act(page: Page, isMobile: boolean, label: string) {
  await expect.poll(async () => (await state(page))?.actionLabel, { timeout: 15_000 }).toBe(label);
  if (isMobile) await page.getByRole("button", { name: label, exact: true }).click();
  else await page.keyboard.press("KeyE");
}

test("serahan kekal selepas lima muat semula segera", async ({ page, isMobile }, testInfo) => {
  test.setTimeout(180_000);
  // Paket prabayar ke alamat yang mempunyai penerima.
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
  await page.getByPlaceholder("Nama kurier...").fill("Ujian Muat Semula");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await ready(page);

  for (let cycle = 1; cycle <= 5; cycle++) {
    await test.step(`Serahan dan muat semula ${cycle}/5`, async () => {
      await page.evaluate((zone) => window.__mks?.goTo(zone), desk);
      await act(page, isMobile, "BUKA GUDANG");
      await page.getByRole("button", { name: "Imbas", exact: true }).first().click();
      await page.getByRole("button", { name: "Muat", exact: true }).first().click();
      await page.getByRole("button", { name: "Bertolak (1 parsel)" }).click();
      const before = await state(page);
      const packet = before?.cargo[0];
      expect(packet?.status).toBe("out_for_delivery");
      if (!packet || before?.money == null) throw new Error("Paket atau pemain ujian tiada");

      await page.evaluate((target) => {
        window.__mks?.goTo(target);
        window.__mks?.setNextCustomer("home");
      }, packet.target);
      await act(page, isMobile, "SERAH PARSEL");
      await page.getByRole("button", { name: "Ambil bukti" }).click();
      const confirm = page.getByRole("button", { name: "Serahkan parsel" });
      await expect(confirm).toBeEnabled();

      // Pastikan simpanan berangkat sudah selesai sebelum menguji perlumbaan serahan.
      await expect
        .poll(() =>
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
                  resolve(get.result?.data.session.cargo.find((p: { id: string }) => p.id === id)?.status);
                get.onerror = () => reject(get.error);
              });
            } finally {
              db.close();
            }
          }, packet.id),
        )
        .toBe("out_for_delivery");

      // Tahan notifikasi pembukaan baharu sahaja; transaksi Chrome kekal sebenar.
      // Klik dan muat semula dalam tugas JS yang sama, tanpa menunggu autosave.
      const navigation = page.waitForEvent("framenavigated", (frame) => frame === page.mainFrame());
      await Promise.all([
        navigation,
        confirm.evaluate((button: HTMLButtonElement) => {
          const open = indexedDB.open.bind(indexedDB);
          indexedDB.open = (name, version) => {
            const request = open(name, version);
            if (name === "misikurir-db") {
              request.addEventListener("success", (event) => event.stopImmediatePropagation());
            }
            return request;
          };
          button.click();
          sessionStorage.setItem("mks-e2e-serahan", JSON.stringify(window.__mks?.state()));
          window.location.reload();
        }),
      ]);
      const delivered: MksState = await page.evaluate(() =>
        JSON.parse(sessionStorage.getItem("mks-e2e-serahan") ?? "null"),
      );
      expect(delivered.money).toBeGreaterThan(before.money);
      expect(delivered.cargo.find((p) => p.id === packet.id)?.status).toBe("delivered");

      await page.getByRole("button", { name: /Teruskan/ }).click();
      await ready(page);
      const restored = await state(page);
      expect(restored?.cargo.find((p) => p.id === packet.id)?.status).toBe("delivered");
      expect(restored?.money).toBe(delivered.money);
      console.log(`[${testInfo.project.name}] ${cycle}/5 ${packet.id}: delivered, wang RM${restored?.money}`);

      if (cycle < 5) {
        await page.evaluate((zone) => window.__mks?.goTo(zone), desk);
        await act(page, isMobile, "TUTUP MANIFEST");
        await page.getByRole("button", { name: "Manifest baharu" }).click();
      }
    });
  }
});

test("kurier baharu sudah disimpan sebelum bertolak, dan kekal selepas muat semula", async ({ page, isMobile }) => {
  test.setTimeout(150_000);
  await page.goto(isMobile ? "/?touch=1" : "/");
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Baru Mula");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await ready(page);
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          new Promise<string | undefined>((resolve, reject) => {
            const open = indexedDB.open("misikurir-db", 2);
            open.onerror = () => reject(open.error);
            open.onsuccess = () => {
              const get = open.result.transaction("saves").objectStore("saves").get("current");
              get.onerror = () => reject(get.error);
              get.onsuccess = () => {
                open.result.close();
                resolve(get.result?.data.player.name);
              };
            };
          }),
      ),
    )
    .toBe("Baru Mula");

  // Wang yang berubah selepas titik selamat terakhir hanya ditulis semasa halaman ditutup.
  await page.evaluate(() => {
    window.__mks?.setMoney(321);
    window.location.reload();
  });
  await page.getByRole("button", { name: /Teruskan/ }).click();
  await ready(page);
  expect((await state(page))?.money).toBe(321);
});
