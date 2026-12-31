import { type Page, expect, test } from "@playwright/test";

const state = (page: Page) => page.evaluate(() => window.__mks?.state());

for (const { musim, notis, hadiah } of [
  { musim: "raya", notis: "Selamat Hari Raya! Setiap pelanggan memberi duit raya RM2.", hadiah: /duit raya RM2\.00/ },
  {
    musim: "krismas",
    notis: "Musim Krismas: salji turun di bandar! Setiap pelanggan memberi hadiah Krismas RM2.",
    hadiah: /hadiah Krismas RM2\.00/,
  },
])
  test(`musim ${musim}: notis dipaparkan dan pelanggan memberi hadiah semasa serahan`, async ({ page, isMobile }) => {
    test.setTimeout(120_000);
    const ralat: string[] = [];
    page.on("console", (m) => m.type() === "error" && ralat.push(m.text()));
    page.on("pageerror", (e) => ralat.push(e.message));
    page.setDefaultTimeout(20_000);
    await page.addInitScript(() => {
      // 0.95: parsel prabayar ke Flat Sri Mawar. Stor menyimpan `Math.random` semasa dimuatkan, jadi nilainya
      // ditukar melalui `dataset` dan bukan dengan menggantikan fungsi itu sekali lagi.
      // Nilai hampir tetap: nilai yang sama tepat memberi setiap bahan three.js ID yang sama, lalu bahannya tertukar.
      let n = 0;
      Math.random = () => {
        n = (n + 1) % 1e6;
        return Number(document.documentElement?.dataset.rawak ?? 0.95) + n * 1e-9;
      };
      // Notis musim menunggu kurier baharu habis belajar.
      localStorage.setItem("mks-tutorial", JSON.stringify({ selesai: true, kekal: true }));
    });
    await page.goto(`/?musim=${musim}&touch=${isMobile ? 1 : 0}`);
    // Menu dibuka selepas seluruh bandar dimuat, yang lebih lama pada komputer yang sibuk.
    await page.getByRole("button", { name: /Permainan Baru/ }).click({ timeout: 60_000 });
    await page.getByPlaceholder("Nama kurier...").fill("Kurier Musim");
    await page.getByRole("button", { name: "Mula Misi" }).click();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.dataset.dunia), { timeout: 60_000 })
      .toBe("siap");
    await expect(page.getByText(notis)).toBeVisible({
      timeout: 20_000,
    });
    const tindakan = async (label: string) => {
      await expect.poll(async () => (await state(page))?.actionLabel).toBe(label);
      if (isMobile) await page.getByRole("button", { name: label, exact: true }).tap();
      else await page.keyboard.press("KeyE");
    };

    await page.evaluate(() => window.__mks?.goTo("zone-pickup-1"));
    await tindakan("BUKA GUDANG");
    await page.getByRole("button", { name: "Imbas", exact: true }).first().click();
    await page.getByRole("button", { name: "Muat", exact: true }).first().click();
    await page.getByRole("button", { name: "Bertolak (1 parsel)" }).click();
    await expect.poll(async () => (await state(page))?.carry.length).toBe(1);
    const sasaran = (await state(page))?.cargo[0].target;
    await page.evaluate((z) => {
      // 0.1: penerima ada di rumah.
      document.documentElement.dataset.rawak = "0.1";
      window.__mks?.goTo(z as string);
    }, sasaran);
    await tindakan("SERAH PARSEL");
    const serah = page.getByRole("dialog", { name: "Panel Serah Terima" });
    await serah.getByRole("button", { name: "Ambil bukti" }).click();
    await serah.getByRole("button", { name: "Serahkan parsel" }).click();
    await expect(page.getByText(hadiah)).toBeVisible();
    // Shader salji yang gagal disusun hanya dilaporkan di konsol. Id berulang datang daripada nombor rawak tetap di atas.
    expect(ralat.filter((r) => !r.includes("two children with the same key"))).toEqual([]);
  });
