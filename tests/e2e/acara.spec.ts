import { type Page, expect, test } from "@playwright/test";

const state = (page: Page) => page.evaluate(() => window.__mks?.state());
const PENUH = 9;

async function mula(page: Page, isMobile: boolean) {
  await page.goto(isMobile ? "/?musim=krismas&touch=1" : "/?musim=krismas&touch=0");
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Kurier Krismas");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.dataset.dunia), { timeout: 60_000 })
    .toBe("siap");
  const tindakan = async (label: string) => {
    await expect.poll(async () => (await state(page))?.actionLabel).toBe(label);
    if (isMobile) await page.getByRole("button", { name: label, exact: true }).tap();
    else await page.keyboard.press("KeyE");
  };
  return { tindakan };
}

test("acara Krismas: dibuka dalam telefon, hadiah diambil di pokok dan diserahkan di pintu", async ({
  page,
  isMobile,
}) => {
  test.setTimeout(180_000);
  const { tindakan } = await mula(page, isMobile);
  const butang = page.getByRole("button", { name: "Acara", exact: true });
  if (isMobile && !(await butang.isVisible())) await page.getByRole("button", { name: "Telefon" }).tap();
  await butang.click();
  const panel = page.getByRole("region", { name: "Hadiah Krismas" });
  await expect(panel).toContainText(`0 daripada ${PENUH} lampu menyala`);
  await panel.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  const tunjuk = panel.getByRole("button", { name: "Tunjuk jalan ke Pokok Krismas" });
  await tunjuk.scrollIntoViewIfNeeded();
  await expect(tunjuk).toBeInViewport({ ratio: 1 });
  expect((await tunjuk.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await tunjuk.click();
  await expect(panel).toBeHidden();
  await expect(page.locator(".nav-hud")).toContainText("Pokok Krismas");

  await page.evaluate(() => window.__mks?.goToTempat("acara"));
  await tindakan("AMBIL HADIAH");
  await panel.getByRole("button", { name: "Ambil hadiah (3)" }).click();
  await expect(panel).toBeHidden();
  const s = await state(page);
  expect(s?.cargo).toHaveLength(3);

  // Hadiah pertama dibawa ke pintu alamat terdekat.
  const parsel = s?.cargo.find((p) => s.carry.includes(p.id)) ?? s?.cargo[0];
  await page.evaluate((id) => window.__mks?.goTo(id), parsel?.target ?? "");
  await tindakan("SERAH PARSEL");
  const serah = page.getByRole("dialog", { name: "Panel Serah Terima" });
  await expect(serah.getByRole("button", { name: "Penerima tiada" })).toHaveCount(0);
  await serah.getByRole("button", { name: "Ambil bukti" }).click();
  await serah.getByRole("button", { name: "Serahkan parsel" }).click();
  await expect(serah).toBeHidden();
  await expect(page.getByText(/^Hadiah sampai!/)).toBeVisible();
  expect((await state(page))?.phase).toBe("delivering");
});

test("bintang dinyalakan di Dataran selepas semua hadiah sampai, dan ganjarannya kekal", async ({ page, isMobile }) => {
  test.setTimeout(150_000);
  const { tindakan } = await mula(page, isMobile);
  await page.evaluate(async () => {
    const { ALAMAT_ACARA } = await import("/src/acara/acara.ts" as string);
    const { useGameStateStore } = await import("/src/store/gamestate.ts" as string);
    for (const z of ALAMAT_ACARA) useGameStateStore.getState().catatAcara(z.id);
    window.__mks?.goToTempat("acara");
  });
  const wang = (await state(page))?.money ?? 0;
  await tindakan("NYALAKAN BINTANG");
  const panel = page.getByRole("region", { name: "Hadiah Krismas" });
  await panel.getByRole("button", { name: "Nyalakan bintang" }).click();
  await expect(panel).toContainText("menyala sepenuhnya");
  await expect(panel.getByRole("button", { name: "Nyalakan bintang" })).toHaveCount(0);
  expect((await state(page))?.money).toBe(wang + 100);
  await panel.getByRole("button", { name: "Tutup" }).click();
  // Acara yang tamat tidak lagi memerlukan butang.
  await expect(page.getByRole("button", { name: "Acara", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Profil kurier" }).click();
  await expect(page.getByRole("region", { name: "Profil Kurier" })).toContainText(/Krismas 20\d\d/);
});
