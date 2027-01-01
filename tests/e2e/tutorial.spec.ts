import { type Page, expect, test } from "@playwright/test";

// Kunci tutorial yang disediakan oleh playwright.config.ts dibuang: kurier di sini benar-benar baharu.
test.use({ storageState: { cookies: [], origins: [] } });

const gambar = process.env.GAMBAR_TUTORIAL;
const state = (page: Page) => page.evaluate(() => window.__mks?.state());
const kad = (page: Page) => page.locator(".ajar");

async function mula(page: Page, isMobile: boolean) {
  await page.addInitScript(() => {
    // Nilai hampir tetap: nilai yang sama tepat memberi setiap bahan three.js ID yang sama, lalu bahannya tertukar.
    let n = 0;
    Math.random = () => {
      n = (n + 1) % 1e6;
      return 0.62 + n * 1e-9;
    };
  });
  await page.goto(`/?touch=${isMobile ? 1 : 0}`);
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Kurier Baharu");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.dataset.dunia), { timeout: 60_000 })
    .toBe("siap");
}

test("tutorial membimbing penghantaran pertama hingga manifest ditutup", async ({ page, isMobile }, info) => {
  test.setTimeout(180_000);
  await mula(page, isMobile);
  const langkah = async (nombor: number, teks: RegExp) => {
    await expect(kad(page)).toContainText(`Tutorial ${nombor}/8`, { timeout: 15_000 });
    await expect(kad(page)).toContainText(teks);
    // Kad mesti benar-benar di hadapan, termasuk semasa panel gudang atau dialog serahan terbuka.
    const nampak = await kad(page).evaluate((el) => {
      const k = el.getBoundingClientRect();
      return [0.03, 0.5, 0.97].every((f) =>
        el.contains(document.elementFromPoint(k.x + k.width * f, k.y + k.height / 2)),
      );
    });
    expect(nampak, `kad langkah ${nombor} tidak terlindung`).toBe(true);
    if (gambar) await page.screenshot({ path: `${gambar}/${info.project.name}-${nombor}-${Date.now()}.png` });
  };
  // Butang sentuh menyebut kenderaan sebenar; label dalaman kekal.
  const buat = async (label: string, butang = label) => {
    await expect.poll(async () => (await state(page))?.actionLabel, { timeout: 15_000 }).toBe(label);
    if (isMobile) await page.getByRole("button", { name: butang, exact: true }).click();
    else await page.keyboard.press("KeyE");
  };
  const ke = (id: string) => page.evaluate((z) => window.__mks?.goTo(z), id);

  await langkah(1, isMobile ? /Abang Din|kayu kawalan/ : /Abang Din|W, A, S dan D/);
  await page.evaluate(() => window.__mks?.standAt(20, 14, 0));
  await langkah(2, /di meja sana|meja isihan/);
  await ke("zone-pickup-1");
  await buat("BUKA GUDANG");
  await langkah(3, /Tekan Imbas|butang Imbas/);
  await page.getByRole("button", { name: "Imbas", exact: true }).first().click();
  await langkah(3, /tekan Muat|Muat bermaksud/);
  await page.getByRole("button", { name: "Muat", exact: true }).first().click();
  await langkah(3, /Tekan Bertolak/);
  await page.getByRole("button", { name: "Bertolak (1 parsel)" }).click();
  await langkah(4, /Bawa parsel ini ke basikal|sebelah basikal/);
  await page.evaluate(() => window.__mks?.goToMotor());
  await buat("LETAK DALAM MOTOR", "LETAK DALAM BASIKAL");
  await langkah(5, /Naik basikal|sebelah basikal/);
  await buat("NAIK BASIKAL");
  await langkah(5, /jejak kuning|untuk jalan|Simpang depan/);

  const paket = (await state(page))?.cargo[0];
  if (!paket) throw new Error("Tiada parsel dalam muatan");
  const alamat = paket.target;
  await page.evaluate((z) => {
    window.__mks?.setNextCustomer("home");
    window.__mks?.parkAt(z);
  }, alamat);
  await langkah(7, /Ambil parsel dari bakul|sebelah basikal/);
  await buat("AMBIL PARSEL");
  await langkah(7, /Bawa ke pintu rumah|bulatan kuning/);
  await ke(alamat);
  await buat("SERAH PARSEL");
  if (paket.cod > 0) {
    await langkah(7, /Kira bakinya|pilih bakinya/);
    const nota = paket.cod <= 20 ? 20 : paket.cod <= 50 ? 50 : 100;
    await page.getByRole("button", { name: `Baki ${(nota - paket.cod).toFixed(2)}` }).click();
  }
  await langkah(7, /sebagai bukti|Ambil bukti/);
  await page.getByRole("button", { name: "Ambil bukti" }).click();
  await langkah(7, /Serahkan parsel/);
  await page.getByRole("button", { name: /Serahkan/ }).click();

  await expect(kad(page)).toContainText("Penghantaran pertama siap");
  if (gambar) await page.screenshot({ path: `${gambar}/${info.project.name}-siap.png` });
  await kad(page).getByRole("button", { name: "Teruskan" }).click();
  await langkah(8, /balik ke gudang|melapor kerja siap|untuk jalan/i);
  await ke("zone-pickup-1");
  await buat("TUTUP MANIFEST");
  await langkah(8, /Kerja pertama selesai|Manifest baharu/);
  await page.getByRole("button", { name: "Manifest baharu" }).click();
  await expect(page.getByText(/Tutorial \d\/8/)).toBeHidden();
  expect(await page.evaluate(() => localStorage.getItem("mks-tutorial"))).toContain('"selesai":true');
});

test("Langkau menamatkan tutorial dan Tetapan boleh mengulanginya", async ({ page, isMobile }) => {
  await mula(page, isMobile);
  await expect(kad(page)).toContainText("Tutorial 1/8");
  await page.getByRole("button", { name: "Langkau tutorial" }).click();
  await expect(kad(page)).toBeHidden();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("mks-tutorial") ?? "{}"))).toMatchObject({
    selesai: true,
    ulang: false,
  });

  // Simpanan semasa menutup halaman tidak dijamin sempat; di sini simpanan mesti wujud sebelum muat semula.
  // Menu menyimpan dahulu, kemudian keluar.
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await expect(page.getByRole("button", { name: /Teruskan/ })).toBeVisible({ timeout: 30_000 });
  await page.reload();
  await page.getByRole("button", { name: "Tetapan" }).click();
  await page.getByRole("button", { name: "Ulang tutorial" }).click();
  await expect(page.getByRole("button", { name: "Ulang tutorial" })).toBeDisabled();
  await expect(page.getByText("Tutorial bermula apabila anda menyambung permainan solo.")).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: /Teruskan/ }).click();
  await expect(kad(page)).toContainText("Tutorial 1/8", { timeout: 60_000 });
});

test("Permainan Baru memulakan panduan semula selepas ia pernah ditamatkan", async ({ page, isMobile }) => {
  await mula(page, isMobile);
  await page.getByRole("button", { name: "Langkau tutorial" }).click();
  await expect(kad(page)).toBeHidden();
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await page.getByRole("button", { name: /^Profil: / }).click();
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Kedua");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await page.getByRole("button", { name: "Ganti dan mula" }).click();
  await expect(kad(page)).toContainText("Tutorial 1/8", { timeout: 60_000 });
});
