import { writeFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

const proof = ".playwright-mcp/plan-033";
const capture = process.env.CAPTURE_033 === "1";

test("ekonomi skuter: tunggang, cas, naik taraf, muat dan sambung simpanan", async ({ page, isMobile }, info) => {
  const name = info.project.name;
  // 041b E: aliran penuh (naik motor → 100 m → turun → gudang → cas → 5 parsel →
  // naik taraf → bertolak → muat semula) mengambil ~99 s pada Chromium headless
  // (~1–4 FPS, satu bingkai boleh mensimulasi sehingga 5 s), jadi had lalai 90 s
  // tidak cukup. Selaras dengan muat-semula-segera (180 s) dan kerjaya-misi (120 s).
  test.setTimeout(180_000);
  // Ujian ekonomi tidak memerlukan resolusi desktop penuh untuk menguji input dan fizik.
  if (!isMobile && !capture) await page.setViewportSize({ width: 640, height: 360 });
  await page.goto("/?touch=1", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Kurir Ujian");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  const state = () => page.evaluate(() => window.__mks?.state());
  await expect
    .poll(() => page.evaluate(() => window.__mks?.renderInfo()?.calls ?? 0), { timeout: 15000 })
    .toBeGreaterThan(0);
  await page.evaluate(() => {
    // Naik taraf kenderaan dibuka pada Lv.2.
    window.__mks?.kurierLama(2);
    window.__mks?.clearLane();
    window.__mks?.prepareScooterRide();
  });
  const initial = (await state())!;
  const action = async (label: string) => {
    await expect.poll(async () => (await state())?.actionLabel, { timeout: 10000 }).toBe(label);
    if (isMobile) await page.getByRole("button", { name: label, exact: true }).tap();
    else await page.keyboard.press("KeyE");
  };
  const cdp = isMobile || capture ? await page.context().newCDPSession(page) : null;
  const frames: string[] = [];
  if (capture && cdp) {
    cdp.on("Page.screencastFrame", ({ data, sessionId }) => {
      frames.push(data);
      void cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
    });
    await cdp.send("Page.startScreencast", { format: "png", maxWidth: 640, maxHeight: 640 });
  }
  await expect.poll(async () => (await state())?.actionLabel).toBe("NAIK MOTOR");
  // Kadar approach diukur daripada kedudukan kamera semasa fasa "menyusul ke sisi
  // motor" (`seatBlend === 0`). Kadar dikira dalam MASA SIMULASI
  // (`transitionTiming.elapsed`), bukan masa pelayar: pada mesin perlahan kadar
  // frame boleh ~3 FPS dan `setTimeout` juga tertahan (~660 ms semasa render
  // berat), jadi masa pelayar tidak pernah memberi lebih daripada dua sampel dan
  // jarak antara sampel bersebelahan lebih pendek daripada panjang laluan.
  // `elapsed` berubah tepat setiap substep fizik, jadi dua sampel dalam fasa
  // menyusul sudah cukup mengira kadar purata yang sah.
  const approach = page.evaluate(
    () =>
      new Promise<{ speed: number; metres: number; samples: number; approachTime: number }>((resolve) => {
        let first: { elapsed: number; x: number; z: number } | undefined;
        let last: typeof first;
        let approachTime = 0;
        let samples = 0;
        let mounting = false;
        function sample() {
          const s = window.__mks?.state();
          const timing = s?.transitionTiming ?? null;
          if (s?.motorTransition === "mounting" && timing) {
            mounting = true;
            approachTime = timing.approachTime;
            if (s.seatBlend === 0 && last?.elapsed !== timing.elapsed) {
              last = { elapsed: timing.elapsed, x: s.visualPos.x, z: s.visualPos.z };
              first ??= last;
              samples += 1;
            }
          }
          if ((mounting && s?.seatBlend !== 0) || (s?.onFoot === false && s.motorTransition === null)) {
            const metres = first && last ? Math.hypot(last.x - first.x, last.z - first.z) : 0;
            const dt = first && last ? last.elapsed - first.elapsed : 0;
            return resolve({ metres, speed: dt > 0 ? metres / dt : 0, samples, approachTime });
          }
          requestAnimationFrame(sample);
        }
        document.documentElement.dataset.observeApproach = "ready";
        sample();
      }),
  );
  await expect(page.locator("html")).toHaveAttribute("data-observe-approach", "ready");
  await action("NAIK MOTOR");
  const measured = await approach;
  // Kurang daripada dua sampel bermakna fasa menyusul tidak sempat diukur.
  expect(measured.samples).toBeGreaterThanOrEqual(2);
  // Kurang daripada dua sampel dalam masa simulasi bermakna kadar tidak boleh dikira.
  expect(measured.approachTime).toBeGreaterThan(0);
  expect(measured.metres).toBeGreaterThan(1);
  expect(measured.speed).toBeLessThanOrEqual(2.53);
  // Naik motor mengambil 8 hingga 9 s pada ~4 FPS (pelukis perisian), sama pada R4 dan pakej UI.
  await expect.poll(async () => (await state())?.motorTransition, { timeout: 20_000 }).toBeNull();
  if (capture && cdp) {
    await cdp.send("Page.stopScreencast");
    const unique = [...new Set(frames)];
    expect(unique.length).toBeGreaterThan(5);
    for (let i = 0; i < 6; i++) {
      await writeFile(
        `${proof}/motor-${name}-${i}.png`,
        Buffer.from(unique[Math.round((i * (unique.length - 1)) / 5)], "base64"),
      );
    }
  }

  const meter = page.getByRole("meter", { name: "Bateri skuter" });
  await expect(meter).toHaveAttribute("aria-valuenow", "100");
  if (isMobile && cdp) {
    const box = (await page.locator(".touch-stick").boundingBox())!;
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y - 42 }] });
  } else await page.keyboard.down("KeyW");
  try {
    // Tenaga dipotong dalam ketulan 50 m; margin 10 m memastikan potongan kedua berlaku.
    await expect
      .poll(async () => (await state())?.motor.z ?? Number.NEGATIVE_INFINITY, { timeout: 35000 })
      .toBeGreaterThan(initial.motor.z + 110);
  } finally {
    if (isMobile && cdp) await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    else await page.keyboard.up("KeyW");
  }
  const riding = (await state())!;
  expect(riding.scooter!.fuel).toBeLessThanOrEqual(initial.scooter!.fuel - 0.025 + 1e-8);
  await expect(meter).not.toHaveAttribute("aria-valuenow", "100");
  const calls = await page.evaluate(() => window.__mks?.renderInfo()?.calls ?? 0);
  expect(calls).toBeGreaterThan(0);
  expect(calls).toBeLessThanOrEqual(isMobile ? 80 : 110);
  console.log(
    `[ekonomi ${name}] ${JSON.stringify({ ...measured, rideMetres: riding.motor.z - initial.motor.z, fuel: riding.scooter?.fuel, calls })}`,
  );
  if (capture) await page.screenshot({ path: `${proof}/hud-bateri-${name}.png` });

  // Lepas pendikit hanya meluncurkan skuter; tekan BREK sebelum cuba turun.
  const brake = page.locator(".touch-btn--brake");
  if (isMobile && cdp) {
    const box = await brake.boundingBox();
    if (!box) throw new Error("Butang BREK tidak kelihatan");
    const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [center] });
  } else {
    await brake.hover();
    await page.mouse.down();
  }
  try {
    await expect(brake).toHaveAttribute("data-active", "true");
    await expect.poll(async () => (await state())?.motorSpeed, { timeout: 15000 }).toBe(0);
  } finally {
    if (isMobile && cdp) await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    else await page.mouse.up();
  }
  await action("TURUN MOTOR");
  await expect.poll(async () => (await state())?.motorTransition, { timeout: 15_000 }).toBeNull();
  await page.evaluate(() => window.__mks?.goTo("zone-pickup-1"));
  await action("BUKA GUDANG");
  const panel = page.getByRole("region", { name: "Gudang: meja isihan" });
  await panel.getByText("Bengkel", { exact: true }).click();
  // Susutan tunggangan sudah diuji. Tinggalkan ruang supaya cas tidak penuh sebelum ia boleh dihentikan.
  await page.evaluate(() => window.__mks?.setActiveFuel(1));
  const charge = panel.getByRole("button", { name: /^Cas bateri/ });
  await expect(charge).toBeEnabled();
  if (capture) {
    await charge.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${proof}/cas-${name}.png` });
  }
  const beforeCharge = (await state())?.scooter?.fuel ?? Number.NaN;
  await charge.click();
  const stopCharge = panel.getByRole("button", { name: "Berhenti cas" });
  await expect(stopCharge).toBeVisible();
  await expect.poll(async () => (await state())?.scooter?.fuel).toBeGreaterThan(beforeCharge);
  await stopCharge.click();
  const afterCharge = await state();
  expect(afterCharge?.scooter?.fuel).toBeLessThan(initial.scooter?.fuel ?? 0);
  expect(afterCharge?.money).toBeCloseTo(initial.money! - (afterCharge!.scooter!.fuel - beforeCharge), 2);

  await page.evaluate(() => window.__mks?.prepareWorkshopCargo());
  await panel.getByRole("button", { name: "Isihan", exact: true }).click();
  const rows = panel.getByRole("listitem").filter({ hasText: /MSK-/ });
  await expect(rows).toHaveCount(5);
  const tracking = (await rows.locator(".wh-row__meta").allTextContents()).map((meta) => meta.split(" · ")[0]);
  const packetRow = (id: string) => rows.filter({ hasText: id });
  for (const [i, id] of tracking.entries()) {
    const row = packetRow(id);
    await row.getByRole("button", { name: "Imbas", exact: true }).click();
    await expect(row.getByText("Sedia dimuat", { exact: true })).toBeVisible();
    await row.getByRole("button", { name: "Muat", exact: true }).click();
    if (i < 4) {
      await expect(row.getByText("Dalam motor", { exact: true })).toBeVisible();
      expect((await state())?.cargo).toHaveLength(i + 1);
    }
  }
  await expect(panel.getByText("Tiada ruang dalam kotak motor")).toBeVisible();
  expect((await state())?.cargo).toHaveLength(4);
  await panel.getByRole("button", { name: "Tutup", exact: true }).click();
  await page.evaluate(() => window.__mks?.goToTempat("bengkel", true));
  await action("BUKA BENGKEL");
  const bengkel = page.getByRole("region", { name: /^Bengkel Motor Raju/ });
  const upgrade = bengkel.getByRole("button", { name: "Naik taraf kapasiti" });
  if (capture) {
    await upgrade.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${proof}/bengkel-${name}.png` });
    if (isMobile) {
      const portrait = page.viewportSize()!;
      await page.setViewportSize({ width: portrait.height, height: portrait.width });
      await upgrade.scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${proof}/bengkel-landskap.png` });
      await page.setViewportSize(portrait);
    }
  }
  await upgrade.click();
  await expect(bengkel.getByText(/Tahap 1\/3 · Muatan 26 → 32 unit/)).toBeVisible();
  await bengkel.getByRole("button", { name: "Tutup", exact: true }).click();
  await page.evaluate(() => window.__mks?.goTo("zone-pickup-1"));
  await action("BUKA GUDANG");
  const lastPacket = packetRow(tracking[4]);
  await lastPacket.getByRole("button", { name: "Muat", exact: true }).click();
  await expect(lastPacket.getByText("Dalam motor", { exact: true })).toBeVisible();
  await expect(panel.getByText(/25\/26 unit/)).toBeVisible();
  await panel.getByRole("button", { name: "Bertolak (5 parsel)" }).click();
  const paid = afterCharge!.money! - 120;
  expect((await state())?.money).toBeCloseTo(paid, 2);

  await page.reload({ waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /Teruskan/ }).click();
  await expect.poll(async () => (await state())?.phase).toBe("delivering");
  const restored = (await state())!;
  expect(restored.cargo).toHaveLength(5);
  expect(restored.scooter).toEqual({ fuel: afterCharge!.scooter!.fuel, cargoLevel: 1 });
  expect(restored.money).toBeCloseTo(paid, 2);
});
