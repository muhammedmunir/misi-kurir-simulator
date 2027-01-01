import { type Locator, expect, test } from "@playwright/test";

for (const [width, height] of [
  [568, 320],
  [640, 360],
  [740, 360],
] as const) {
  test(`HUD sentuh ${width}×${height}: kawalan tidak menutup panel arahan`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "pixel-7", "Susun atur kawalan sentuh diuji pada profil Pixel 7.");
    await page.setViewportSize({ width, height });
    await page.goto("/?touch=1", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("button", { name: /Permainan Baru/ })).toBeVisible();
    // Menu biasa lebih tinggi daripada skrin ini; pautan terakhirnya mesti boleh ditatal sehingga kelihatan penuh.
    const kredit = page.locator(".menu__kaki a").last();
    await kredit.scrollIntoViewIfNeeded();
    await expect(kredit).toBeInViewport({ ratio: 1 });
    await page.getByRole("button", { name: /Permainan Baru/ }).click();
    await page.getByPlaceholder("Nama kurier...").fill("Kurir Ujian");
    await page.getByRole("button", { name: "Mula Misi" }).click();
    await expect(page.locator("canvas[data-engine]")).toBeVisible();

    const lari = page.getByRole("button", { name: "Lari", exact: true });
    // Diam: pijakan baharu pada pedal kiri mengundur.
    const brek = page.getByRole("button", { name: "UNDUR", exact: true });
    const kayuh = page.getByRole("button", { name: "KAYUH", exact: true });
    const action = page.locator(".touch-btn--action");
    const stick = page.locator(".touch-stick");
    const instructions = page.locator(".hud-bottom");

    async function checkLayout(state: string, gerak: Locator) {
      for (const [name, control] of [
        ["gerak", gerak],
        ["tindakan", action],
        ["joystick", stick],
      ] as const) {
        await expect(control).toBeVisible();
        const [target, panel] = await Promise.all([
          control.evaluate((element) => element.getBoundingClientRect().toJSON()),
          instructions.evaluate((element) => element.getBoundingClientRect().toJSON()),
        ]);
        const label = `${state}: ${name} ${JSON.stringify(target)} / panel ${JSON.stringify(panel)}`;
        expect.soft(target.width, label).toBeGreaterThanOrEqual(44);
        expect.soft(target.height, label).toBeGreaterThanOrEqual(44);
        expect.soft(target.left, label).toBeGreaterThanOrEqual(0);
        expect.soft(target.top, label).toBeGreaterThanOrEqual(0);
        expect.soft(target.right, label).toBeLessThanOrEqual(width);
        expect.soft(target.bottom, label).toBeLessThanOrEqual(height);
        expect
          .soft(
            target.right <= panel.left ||
              target.left >= panel.right ||
              target.bottom <= panel.top ||
              target.top >= panel.bottom,
            label,
          )
          .toBe(true);
      }
    }

    // Notis panggilan ialah notis biasa yang paling panjang; peta mini pernah menutup permulaannya.
    const tindih = await page.evaluate(() => {
      const notis = document.createElement("output");
      notis.className = "notis notis--waktu";
      notis.textContent = "Puan Siti Aminah menelefon: “Boleh sampai sebelum 14:35?” Bonus RM12.";
      document.querySelector(".hud-notis")?.append(notis);
      const kotak = (e: Element | null) => e?.getBoundingClientRect() ?? new DOMRect();
      const [n, peta, arah, wang] = [
        notis,
        document.querySelector(".minimap"),
        document.querySelector(".nav-hud"),
        document.querySelector(".hud-top__profil"),
      ].map(kotak);
      notis.remove();
      return { notis: peta.right - n.left, arah: arah.width ? wang.right - arah.left : 0, kanan: n.right };
    });
    expect(tindih.notis, "notis bermula di sebelah peta mini").toBeLessThanOrEqual(0);
    expect(tindih.arah, "papan arah tidak menyentuh kad wang").toBeLessThanOrEqual(0);
    expect(tindih.kanan).toBeLessThanOrEqual(width);

    await page.evaluate(() => window.__mks?.goToMotor());
    await expect(action).toHaveText("NAIK BASIKAL");
    await checkLayout("berjalan", lari);
    await action.tap();
    await expect(action).toHaveText("TURUN BASIKAL", { timeout: 30_000 });
    await checkLayout("menunggang", kayuh);
    await checkLayout("menunggang", brek);
    const kotak = await Promise.all([stick, action, brek, kayuh].map((l) => l.boundingBox()));
    for (let i = 1; i < kotak.length; i++) {
      const [kiri, kanan] = [kotak[i - 1], kotak[i]];
      expect(
        (kiri?.x ?? 0) + (kiri?.width ?? 0),
        "stereng, tindakan, brek dan gas tidak bertindih",
      ).toBeLessThanOrEqual(kanan?.x ?? 0);
    }
    if (process.env.MKS_CAPTURE_HUD === "1" && testInfo.errors.length === 0) {
      await page.screenshot({ path: `.playwright-mcp/plan-030/hud-${width}x${height}.png`, scale: "css" });
    }
  });
}
