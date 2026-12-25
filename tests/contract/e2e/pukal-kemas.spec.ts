/**
 * E2E Pelan 042b — kemasan kerja pukal: kotak pukal dipegang dengan betul dan nama premis tidak berganda.
 * Ditulis oleh perancang. C9 TIDAK boleh menyunting fail ini.
 *
 * Punca (disahkan perancang pada master 2acd6fc):
 * - `frame.ts` menskala `boxes[0]` 1.6× pada pusatnya sendiri, tetapi pose genggaman tidak berubah:
 *   tangan kekal pada sisi kotak kecil (0.42 m) dan tenggelam ~0.13 m ke dalam kotak pukal (0.67 m).
 *   Tangkapan 042 menunjukkan kotak setinggi topi.
 * - Kotak pukal memakai nama premis sebagai `receiverName`, jadi panel gudang menulis
 *   "Bengkel Motor Raju · Bengkel Motor Raju" dan HUD "Seterusnya: X (X)".
 *
 * API dev baharu (src/dev/test-api.ts sahaja, di bawah import.meta.env.DEV):
 * - `prepareBulkCarry(): void` — van-kargo dimiliki dan aktif; satu kotak pukal ke Pusat Industri
 *   Timur sudah diimbas, dimuat dan dihantar melalui fungsi gudang sebenar; kurier berjalan kaki
 *   dekat van di hadapan premis itu dengan kotak itu DI TANGAN (`takeFromMotor`).
 * - `bulkGrip(): { left: number; right: number; boxTop: number; boxBottom: number; headBottom: number;
 *   size: [number, number, number] } | null`
 *   — `left`/`right`: jarak dunia (m) dari tulang hujung tangan kurier Mini (`tangan-1` / `tangan--1`)
 *   ke permukaan terdekat kotak pukal (kotak berorientasi; titik di DALAM kotak dikira jaraknya ke
 *   permukaan, bukan 0); `boxTop`/`boxBottom`: y dunia atas/bawah kotak; `headBottom`: y dunia tulang
 *   `head` kurier; `size`: dimensi dunia kotak (m). `null` jika tiada kotak pukal di tangan.
 */
import { type Page, expect, test } from "@playwright/test";

type Grip = {
  left: number;
  right: number;
  boxTop: number;
  boxBottom: number;
  headBottom: number;
  size: [number, number, number];
} | null;
type Extra = { prepareBulkCarry(): void; bulkGrip(): Grip };
const grip = (page: Page) => page.evaluate(() => (window as unknown as { __mks: Extra }).__mks.bulkGrip());

async function start(page: Page) {
  await page.goto("/?watak=mini&touch=0");
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Pukal");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await expect
    .poll(() => page.evaluate(() => window.__mks?.renderInfo()?.calls ?? 0), { timeout: 60_000 })
    .toBeGreaterThan(0);
}

test.beforeEach(({ isMobile }) => {
  test.skip(isMobile, "ukuran rangka dan teks sama pada kedua-dua profil: desktop sahaja");
});

test.describe("kotak pukal di tangan", () => {
  test.beforeEach(async ({ page }) => {
    await start(page);
    await page.evaluate(() => (window as unknown as { __mks: Extra }).__mks.prepareBulkCarry());
    await expect.poll(() => grip(page), { timeout: 30_000 }).not.toBeNull();
  });

  test("kotak pukal: besar, di hadapan badan di bawah kepala, kedua-dua tangan di permukaan kotak", async ({
    page,
  }) => {
    // Biar beberapa bingkai pose berlalu, kemudian ukur beberapa kali (berdiri dan berjalan).
    for (const walk of [false, true]) {
      if (walk) await page.keyboard.down("KeyW");
      try {
        for (let i = 0; i < 4; i++) {
          await page.waitForTimeout(300);
          const g = await grip(page);
          expect(g).not.toBeNull();
          if (!g) return;
          const tag = walk ? "berjalan" : "berdiri";
          expect(Math.max(...g.size), `${tag}: sisi terbesar kotak`).toBeGreaterThanOrEqual(0.6);
          expect(g.size[0] * g.size[1] * g.size[2], `${tag}: isi padu kotak`).toBeGreaterThanOrEqual(0.12);
          expect(g.left, `${tag}: tangan kiri ${g.left.toFixed(3)} m dari permukaan`).toBeLessThanOrEqual(0.05);
          expect(g.right, `${tag}: tangan kanan ${g.right.toFixed(3)} m dari permukaan`).toBeLessThanOrEqual(0.05);
          expect(g.boxTop, `${tag}: atas kotak di bawah kepala`).toBeLessThanOrEqual(g.headBottom + 0.02);
          expect(g.boxBottom, `${tag}: kotak tidak diseret di tanah`).toBeGreaterThanOrEqual(0.15);
        }
      } finally {
        if (walk) await page.keyboard.up("KeyW");
      }
    }
  });

  test("nama premis kotak pukal tidak ditulis dua kali (HUD)", async ({ page }) => {
    const text = await page.evaluate(() => document.body.innerText);
    expect(text).toContain("Pusat Industri Timur");
    expect(text).not.toMatch(/Seterusnya: ([^\n(]+?) \(\1\)/);
    expect(text).not.toMatch(/Pusat Industri Timur · Pusat Industri Timur/);
  });
});

test("panel gudang dengan van: nama premis kotak pukal tidak ditulis dua kali", async ({ page }) => {
  await start(page);
  await page.evaluate(() => {
    window.__mks?.kurierLama(20);
    window.__mks?.setMoney(40000);
    window.__mks?.goTo("zone-pickup-1");
  });
  await expect
    .poll(() => page.evaluate(() => window.__mks?.state().nearbyZoneId), { timeout: 15_000 })
    .toBe("zone-pickup-1");
  await page.evaluate(() => {
    window.__mks?.beliKenderaan("van-kargo");
    window.__mks?.gunaKenderaan("van-kargo");
  });
  await page.keyboard.press("KeyE");
  const panel = page.getByRole("region", { name: "Gudang: meja isihan" });
  await expect(panel.getByText(/pukal/i).first()).toBeVisible({ timeout: 15_000 });
  const text = await panel.innerText();
  // Contoh gagal: "Bengkel Motor Raju · Bengkel Motor Raju Pukal Perlu van".
  expect(text).not.toMatch(/(\S[^\n·]{2,}?) · \1\b/);
});
