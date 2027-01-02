import { expect, test } from "@playwright/test";
import type { Career } from "../../src/career/missions";
import type { Player } from "../../src/types/game";

test("ganjaran ekspres dan misi COD kekal selepas muat semula", async ({ page, isMobile }, info) => {
  test.setTimeout(180_000);
  await page.addInitScript(() => {
    // Nilai hampir tetap: nilai yang sama tepat memberi setiap bahan three.js ID yang sama, lalu bahannya tertukar.
    let n = 0;
    Math.random = () => {
      n = (n + 1) % 1e6;
      return 0.1 + n * 1e-9;
    };
  });
  await page.goto(isMobile ? "/?touch=1" : "/");
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Kurir Ujian");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  const state = () => page.evaluate(() => window.__mks?.state());
  const read = () =>
    page.evaluate(() => {
      const { player, career } = window.__mks!.store!.getState() as { player: Player; career: Career };
      return { player, career };
    });
  await expect
    .poll(() => page.evaluate(() => window.__mks?.renderInfo()?.calls ?? 0), { timeout: 60_000 })
    .toBeGreaterThan(0);
  await page.evaluate(() => {
    const game = window.__mks!.store!.getState() as { updatePlayer(fn: () => Partial<Player>): void };
    game.updatePlayer(() => ({ reputation: 20 }));
    window.__mks!.goTo("zone-pickup-1");
  });
  // Butang sentuh menyebut kenderaan sebenar; label dalaman kekal.
  const act = async (label: string, butang = label) => {
    await expect.poll(async () => (await state())?.actionLabel, { timeout: 15_000 }).toBe(label);
    if (isMobile) await page.getByRole("button", { name: butang, exact: true }).tap();
    else await page.keyboard.press("KeyE");
  };
  const shot = async (name: string) => {
    if (process.env.CAPTURE_034 === "1")
      await page.screenshot({ path: `.playwright-mcp/plan-034/${name}-${info.project.name}.png` });
  };
  // 041b E: parkAt mengekalkan heading motor (0 sejak a85a94f), jadi pemain
  // berdiri menghadap +Z: KeyW/joystick atas membawa ke motor (+Z),
  // KeyS/joystick bawah ke pintu (-Z).
  const cdp = isMobile ? await page.context().newCDPSession(page) : null;
  const walk = async (right: boolean, label: string) => {
    const start = (await state())!.pos.z;
    const key = right ? "KeyW" : "KeyS";
    if (cdp) {
      const box = (await page.locator(".touch-stick").boundingBox())!;
      const x = box.x + box.width / 2;
      const y = box.y + box.height / 2;
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x, y: y + (right ? -42 : 42) }],
      });
    } else await page.keyboard.down(key);
    try {
      await expect.poll(async () => (await state())?.actionLabel, { timeout: 25_000, intervals: [100] }).toBe(label);
    } finally {
      if (cdp) await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      else await page.keyboard.up(key);
    }
    expect(((await state())!.pos.z - start) * (right ? 1 : -1)).toBeGreaterThan(1);
  };
  const before = (await read()).player.money;
  await act("BUKA GUDANG");
  const panel = page.getByRole("region", { name: "Gudang: meja isihan" });
  await expect(panel.getByText("EKSPRES", { exact: true }).first()).toBeVisible();
  for (let i = 0; i < 2; i++) {
    await panel.getByRole("button", { name: "Imbas", exact: true }).first().click();
    await panel.getByRole("button", { name: "Muat", exact: true }).first().click();
  }
  await panel.getByRole("button", { name: "Bertolak (2 parsel)" }).click();
  await expect(page.getByRole("timer", { name: /Baki masa ekspres: \d\d:\d\d/ })).toBeVisible();
  await shot("hud-ekspres");
  const [first, second] = (await state())!.cargo;
  expect(second.target).toBe(first.target);
  const calls = await page.evaluate(() => window.__mks!.renderInfo()!.calls);
  expect(calls).toBeGreaterThan(0);
  expect(calls).toBeLessThanOrEqual(isMobile ? 80 : 110);
  console.log(`[${info.project.name}] calls=${calls}`);
  await page.evaluate(() => window.__mks!.goToMotor());
  await act("LETAK DALAM MOTOR", "LETAK DALAM BASIKAL");
  await page.evaluate((id) => window.__mks!.parkAt(id), first.target);
  // Pakej UI: dua parsel ke alamat yang sama diambil dan diserahkan dalam satu lawatan.
  await act("AMBIL PARSEL");
  expect([...(await state())!.carry].sort()).toEqual([first.id, second.id].sort());
  await page.evaluate(() => window.__mks!.setNextCustomer("home"));
  await walk(false, "SERAH PARSEL");
  await act("SERAH PARSEL");
  const handover = page.getByRole("dialog", { name: "Panel Serah Terima" });
  await expect(handover.getByRole("button", { name: "Ambil bukti", exact: true })).toBeEnabled();
  const press = async (name: string) => {
    const button = handover.getByRole("button", { name, exact: true });
    if (isMobile) await button.tap({ timeout: 15_000 });
    else await button.click({ timeout: 15_000 });
  };
  await press("Ambil bukti");
  await expect(handover.getByRole("button", { name: "Bukti: foto diambil" })).toBeDisabled();
  const cod = first.cod + second.cod;
  const banknote = cod <= 20 ? 20 : cod <= 50 ? 50 : 100;
  await press(`Baki ${(banknote - cod).toFixed(2)}`);
  await expect(handover.getByText(/^COD diterima:/)).toBeVisible();
  await press("Serahkan parsel");
  // Telefon menyorokkan notis di belakang panel; masa 5.5 s bermula selepas panel ditutup.
  await expect(page.getByRole("status").filter({ hasText: /Misi selesai: Kutip bayaran COD/ })).toBeVisible();
  await shot("notis-misi");
  await expect.poll(async () => (await state())?.cargo.map((p) => p.status)).toEqual(["delivered", "delivered"]);
  const { player, career } = await read();
  // Ganjaran setiap parsel (4.73) dan bonus misi (8) sama seperti dua serahan berasingan.
  expect(player.money).toBeCloseTo(before + 4.73 * 2 + 8, 2);
  expect(career.missions.find((m) => m.kind === "delivered")?.progress).toBe(2);
  const completed = await read();
  await page.getByRole("button", { name: "Profil kurier" }).click();
  await expect(page.getByText("Siap · 2/2", { exact: true })).toBeVisible();
  await shot("profil-misi");
  await page.getByRole("region", { name: "Profil Kurier" }).getByRole("button", { name: "Tutup" }).click();
  await page.evaluate(() => window.__mks!.goTo("zone-pickup-1"));
  await act("TUTUP MANIFEST");
  await expect(page.getByText("Misi harian siap", { exact: true })).toBeVisible();
  await expect(page.getByText("1 / 3", { exact: true })).toBeVisible();
  await shot("ringkasan-manifest");
  await test.step("Simpanan manual disahkan dan tidak memadam notis serahan", async () => {
    const saveModule = "/src/save/backend.ts";
    const savedAt = () =>
      page.evaluate(async (path) => {
        const { saveBackends } = (await import(path)) as typeof import("../../src/save/backend");
        const record = (await saveBackends.current.read()) as { savedAt: number } | null;
        return record?.savedAt ?? 0;
      }, saveModule);
    // Bacaan IndexedDB menunggu tulisan autosimpan sedia ada selesai.
    const autosavedAt = await savedAt();
    expect(autosavedAt).toBeGreaterThan(0);
    const manualSaveTime = await page.evaluate((previous) => Math.max(Date.now(), previous + 1), autosavedAt);
    await page.clock.setFixedTime(manualSaveTime);
    const profil = page.getByRole("region", { name: "Profil Kurier" });
    await page.getByRole("button", { name: "Profil kurier" }).click();
    const notice = "Parsel telah diserahkan.";
    // Melalui __mks supaya keadaan ditukar pada stor yang sama dengan aplikasi.
    await page.evaluate((text) => window.__mks!.showCompleteMessage(text), notice);
    await profil.getByRole("button", { name: "Simpan", exact: true }).click();
    await expect(profil.getByRole("button", { name: "Sudah disimpan" })).toBeVisible();
    await expect.poll(savedAt).toBe(manualSaveTime);
    // Pada telefon, notis tersorok di belakang profil sehingga ia ditutup.
    await profil.getByRole("button", { name: "Tutup" }).click();
    await expect(page.getByText(notice, { exact: true })).toBeVisible();
  });
  // 041b E: selepas reload, halaman sejuk memuat semula chunk lazy GameScene3D
  // dan handleContinue membaca IndexedDB secara async; pada Chromium headless
  // (~1–4 FPS) ini mengambil masa, jadi callback poll mesti toleran null
  // (player === null ketika menu masih dipapar) dan diberi masa yang cukup.
  // Jangkaan nilai kekal tepat — tiada assertion dilonggarkan.
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByRole("button", { name: /Teruskan/ })).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: /Teruskan/ }).click();
  await expect.poll(async () => (await read()).player?.money, { timeout: 60_000 }).toBe(completed.player.money);
  expect((await read()).career).toEqual(completed.career);
});

test("Meja Isihan dan butang terakhir Bengkel pada telefon kecil", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Semakan susun atur dan input sentuh telefon");
  await page.setViewportSize({ width: 568, height: 320 });
  await page.goto("/?touch=1");
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Kurir Ujian");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await expect
    .poll(() => page.evaluate(() => window.__mks?.renderInfo()?.calls ?? 0), { timeout: 45_000 })
    .toBeGreaterThan(0);
  await page.evaluate(() => {
    // Naik taraf kenderaan dibuka pada Lv.2.
    window.__mks!.kurierLama(2);
    window.__mks!.prepareScooterRide();
    window.__mks!.goTo("zone-pickup-1");
  });
  await page.getByRole("button", { name: "BUKA GUDANG", exact: true }).tap();
  const panel = page.getByRole("region", { name: "Gudang: meja isihan" });
  const header = panel.locator(".wh-panel__head");
  // Panel meluncur masuk; kedudukannya diukur selepas ia berhenti.
  await panel.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  const top = (await header.boundingBox())!.y;
  const isi = panel.locator(".wh-isi");
  await isi.evaluate((el) => {
    el.scrollTop = 120;
  });
  expect(await isi.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  expect((await header.boundingBox())!.y).toBeCloseTo(top, 0);
  expect(
    await header.evaluate((el) => {
      const title = el.querySelector(".wh-panel__title")!.getBoundingClientRect();
      return el.contains(document.elementFromPoint(title.x + title.width / 2, title.y + title.height / 2));
    }),
  ).toBe(true);
  if (process.env.CAPTURE_034 === "1") {
    await page.screenshot({ path: ".playwright-mcp/plan-034/gudang-360-selepas.png" });
  }

  await page.setViewportSize({ width: 640, height: 360 });
  await panel.getByRole("button", { name: "Tutup", exact: true }).tap();
  await page.evaluate(() => window.__mks!.goToTempat("bengkel", true));
  await page.getByRole("button", { name: "BUKA BENGKEL", exact: true }).tap();
  const bengkel = page.getByRole("region", { name: /^Bengkel Motor Raju/ });
  const upgrade = bengkel.getByRole("button", { name: "Naik taraf bateri", exact: true });
  await upgrade.scrollIntoViewIfNeeded();
  await expect(upgrade).toBeInViewport({ ratio: 1 });
  await upgrade.tap({ trial: true });
  if (process.env.CAPTURE_034 === "1") {
    await page.screenshot({ path: ".playwright-mcp/plan-034/bengkel-landskap.png" });
  }
  const balance = () => page.evaluate(() => window.__mks!.state().money!);
  const before = await balance();
  await upgrade.tap();
  expect(await balance()).toBeLessThan(before);
  await expect(upgrade.locator("..")).toContainText(/Tahap 1\//);
});
