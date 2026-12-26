/** E2E: maklum balas sampai ke halaman pemilik, dan pemain boleh memadam rekod onlinenya. Memakai pelayan tiruan kekal. */
import { expect, test } from "@playwright/test";

const PELAYAN = process.env.MKS_KEKAL_URL ?? "http://127.0.0.1:8788";

test("maklum balas dihantar, dibaca dan dipadam oleh pemilik", async ({ page, context }) => {
  const nota = `Susah cari rumah <img src=x onerror=alert(1)> ${Date.now()}`;
  await page.goto("/?touch=0");
  await page.getByRole("button", { name: "Maklum balas" }).click();
  await expect(page.getByText(/Dihantar kepada pembangun/)).toBeVisible();
  await page.getByRole("button", { name: "2 - mengelirukan" }).click();
  await page.getByLabel("Nota (pilihan)").fill(nota);

  // Percubaan pertama gagal; entri dihantar semula apabila borang dibuka lagi.
  await context.route("**/maklum-balas", (route) => route.abort());
  await page.getByRole("button", { name: "Hantar" }).click();
  await expect(page.getByRole("status")).toContainText("tidak dapat dihubungi");
  await context.unroute("**/maklum-balas");
  const dihantar = page.waitForResponse((r) => r.url().endsWith("/maklum-balas") && r.status() === 204);
  await page.getByRole("button", { name: "Kembali" }).click();
  await page.getByRole("button", { name: "Maklum balas" }).click();
  expect((await dihantar).request().postDataJSON()).not.toHaveProperty("status");

  const pemilik = await context.newPage();
  await pemilik.goto(`${PELAYAN}/pemilik`);
  await pemilik.getByLabel("Kunci pemilik").fill("kunci-yang-salah");
  await pemilik.getByRole("button", { name: "Buka papan pemuka" }).click();
  await expect(pemilik.getByRole("status")).toContainText("Kunci tidak betul");
  await pemilik.getByLabel("Kunci pemilik").fill("kunci-ujian-tempatan");
  await pemilik.getByRole("button", { name: "Buka papan pemuka" }).click();
  await expect(pemilik.getByRole("heading", { name: "Sedang bermain" })).toBeVisible();
  await pemilik.getByRole("link", { name: /Maklum balas/ }).click();
  const entri = pemilik.getByRole("listitem").filter({ hasText: nota });
  await expect(entri).toHaveCount(1);
  await expect(entri.locator("img")).toHaveCount(0);
  await entri.getByRole("button", { name: "Tanda selesai" }).click();
  await expect(entri).toHaveCount(0);
  // Muat semula mengekalkan log masuk, bahagian yang dibuka dan tanda selesai.
  await pemilik.reload();
  await expect(pemilik.getByLabel("Cari dalam nota")).toBeVisible();
  await expect(entri).toHaveCount(0);
  await pemilik.getByLabel("Status").selectOption("Selesai");
  await expect(entri).toHaveCount(1);
  await entri.getByRole("button", { name: /Padam/ }).click();
  await expect(entri).toHaveCount(1);
  await entri.getByRole("button", { name: /Padam/ }).click();
  await expect(entri).toHaveCount(0);
});

test("bermain solo dikira pada papan pemuka tanpa menghantar pengenalan", async ({ page, context }) => {
  test.setTimeout(90_000);
  await page.goto("/?touch=0");
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Kurir Ujian");
  const denyut = page.waitForResponse((r) => r.url().endsWith("/kiraan") && r.status() === 204, { timeout: 60_000 });
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await page.getByRole("button", { name: "Main bersendirian" }).click();
  expect((await denyut).request().postDataJSON()).toEqual({
    mod: "solo",
    telefon: expect.any(Boolean),
    hari: true,
    minggu: true,
    bulan: true,
    baharu: true,
  });

  const pemilik = await context.newPage();
  await pemilik.goto(`${PELAYAN}/pemilik`);
  await pemilik.getByLabel("Kunci pemilik").fill("kunci-ujian-tempatan");
  await pemilik.getByRole("button", { name: "Buka papan pemuka" }).click();
  await expect(pemilik.locator("#hari")).not.toHaveText("0");
  await expect(pemilik.locator("#kiniapa")).toContainText("solo");
  await expect(pemilik.getByRole("img", { name: /Pemain setiap hari/ })).toBeVisible();
  await pemilik.getByRole("button", { name: "Kunci halaman" }).click();
  await expect(pemilik.getByLabel("Kunci pemilik")).toBeVisible();
  await expect(pemilik.locator("#hari")).toBeHidden();
});

test("pemain memadam kemajuan onlinenya", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/?touch=0");
  await page.getByRole("button", { name: "Tetapan" }).click();
  await expect(page.getByRole("button", { name: "Padam data permainan" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Padam kemajuan online" })).toHaveCount(0);
  await page.getByRole("button", { name: "Kembali" }).click();

  await page.getByRole("button", { name: /Main bersama/ }).click();
  await expect(page.getByRole("link", { name: "Dasar Privasi" })).toHaveAttribute("href", /privasi\.html$/);
  await page.getByLabel("Nama samaran").fill("Zul");
  await page.getByRole("button", { name: "Cipta bilik" }).click();
  await expect(page.getByText("RM700.00").first()).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Beli E-Skuter Gen-2" }).click();
  await expect(page.getByText("RM50.00").first()).toBeVisible();
  await page.getByRole("button", { name: "Jana kod pemulihan" }).click();
  const kod = (await page.locator(".online-lobby__kod code").textContent()) as string;
  await page.getByRole("button", { name: "Keluar bilik" }).click();
  await page.getByRole("button", { name: "Kembali" }).click();

  await page.getByRole("button", { name: "Tetapan" }).click();
  await page.getByRole("button", { name: "Padam kemajuan online" }).click();
  const tanya = page.getByRole("alertdialog", { name: "Padam kemajuan online?" });
  await tanya.getByRole("button", { name: "Batal" }).click();
  await expect(tanya).toBeHidden();
  await page.getByRole("button", { name: "Padam kemajuan online" }).click();
  await tanya.getByRole("button", { name: "Padam" }).click();
  await expect(page.getByText("Kemajuan online dipadam daripada pelayan.")).toBeVisible();
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("mks-online-")))).toEqual([]);
  await page.getByRole("button", { name: "Kembali" }).click();

  await page.getByRole("button", { name: /Main bersama/ }).click();
  await page.getByText("Ada kod pemulihan?").click();
  await page.getByLabel("Kod pemulihan").fill(kod);
  await page.getByRole("button", { name: "Pulihkan kemajuan" }).click();
  await expect(page.getByRole("alert")).toContainText("tidak ditemui");
});

test("papan pendahulu kosong, terisi, dan gagal dimuat", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const skor = (nama: string, wang: number, serahan: number) => ({ nama, wang, serahan });
  await page.goto("/?touch=0");
  const buka = () => page.getByRole("button", { name: "Papan pendahulu" }).click();
  await buka();
  await expect(page.getByRole("heading", { name: "Papan pendahulu", exact: true })).toBeVisible();
  await expect(page.getByText(/Tempat pertama masih kosong/)).toBeVisible();
  await page.getByRole("button", { name: "Kembali" }).click();

  await page.route("**/papan", (route) =>
    route.fulfill({
      json: {
        minggu: [skor("Aina", 120, 6), skor("Zul", 120, 5), skor("Nama Enam Belas_", 80, 4)],
        semua: [skor("Aina", 5400, 260)],
        saya: { minggu: { ...skor("Zul", 120, 5), tempat: 1 }, semua: { ...skor("Zul", 120, 5), tempat: 88 } },
        tamat: Date.now() + 5 * 3_600_000,
      },
    }),
  );
  await buka();
  const baris = page.getByRole("listitem");
  await expect(baris).toHaveCount(3);
  await expect(baris.nth(1)).toContainText("Zul (anda)");
  await expect(baris.nth(2)).toContainText("3");
  await expect(page.getByText(/bermula semula 5 jam lagi/)).toBeVisible();
  await page.getByRole("button", { name: "Sepanjang masa" }).click();
  await expect(baris).toHaveCount(1);
  await expect(page.getByText("88")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await page.getByRole("button", { name: "Kembali" }).click();

  await page.unroute("**/papan");
  await page.route("**/papan", (route) => route.abort());
  await buka();
  await expect(page.getByRole("alert")).toContainText("tidak dapat diambil");
  await page.unroute("**/papan");
  await page.getByRole("button", { name: "Cuba lagi" }).click();
  await expect(page.getByText(/Tempat pertama masih kosong/)).toBeVisible();
});

test("jemputan WhatsApp membuka lobi dengan kod terisi", async ({ page, browser }) => {
  await page.goto("/?touch=0");
  await page.getByRole("button", { name: /Main bersama/ }).click();
  await page.getByLabel("Nama samaran").fill("Zul");
  await page.getByRole("button", { name: "Cipta bilik" }).click();
  const ajak = page.getByRole("link", { name: "Ajak kawan melalui WhatsApp" });
  await expect(ajak).toBeVisible({ timeout: 20_000 });
  const teks = new URL((await ajak.getAttribute("href")) as string).searchParams.get("text") as string;
  const kod = ((await page.locator(".online-lobby__invite code").textContent()) as string).trim();
  const pautan = teks.slice(teks.indexOf("http"));
  expect(teks).toContain(kod);

  const kawan = await (await browser.newContext({ viewport: { width: 360, height: 740 } })).newPage();
  await kawan.goto(pautan);
  await expect(kawan.getByText(`Anda dijemput ke bilik ${kod}`)).toBeVisible();
  await kawan.getByLabel("Nama samaran").fill("Mei");
  await kawan.getByRole("button", { name: "Sertai" }).click();
  await expect(kawan.getByText("2/8 pemain")).toBeVisible({ timeout: 20_000 });
  await kawan.context().close();
});

test("halaman polisi boleh dibuka dan muat pada telefon", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  for (const [fail, tajuk] of [
    ["privasi", "Dasar Privasi"],
    ["terma", "Terma Penggunaan"],
    ["kredit", "Kredit dan lesen"],
  ]) {
    await page.goto(`/${fail}.html`);
    await expect(page.getByRole("heading", { level: 1, name: tajuk })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
});
