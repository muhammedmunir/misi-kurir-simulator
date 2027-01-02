import { type Locator, type Page, expect, test } from "@playwright/test";
import { modelOf } from "../../src/vehicles/catalog";
import { refillCost } from "../../src/vehicles/energy";

const proof = ".playwright-mcp/plan-036-susulan";
const capture = process.env.CAPTURE_036 === "1";

async function start(page: Page, isMobile: boolean) {
  await page.goto(`/?touch=${isMobile ? 1 : 0}`, { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Kurir Ujian");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await expect
    .poll(() => page.evaluate(() => window.__mks?.renderInfo()?.calls ?? 0), { timeout: 45_000 })
    .toBeGreaterThan(0);
}

function requireModel(id: string) {
  const model = modelOf(id);
  if (!model) throw new Error(`Model kenderaan tidak wujud: ${id}`);
  return model;
}

/** Dijalankan di dalam halaman: `window.__mks` mesti wujud sebelum ujian meneruskan. */
function readState() {
  const mks = window.__mks;
  if (!mks) throw new Error("window.__mks tidak tersedia");
  return mks.state();
}

function readSetup(money: number) {
  const mks = window.__mks;
  if (!mks) throw new Error("window.__mks tidak tersedia");
  mks.kurierLama(20);
  mks.setMoney(money);
  mks.goTo("zone-pickup-1");
}

function readFuelAndRoute({ fuel, route }: { fuel: number; route: "jalan" | "pam" }) {
  const mks = window.__mks;
  if (!mks) throw new Error("window.__mks tidak tersedia");
  mks.setActiveFuel(fuel);
  mks.prepareVehicleRoute(route);
}

function controls(page: Page, isMobile: boolean) {
  const state = () => page.evaluate(readState);
  const press = (button: Locator) => (isMobile ? button.tap() : button.click());
  /** Scene 3D mesti sudah render sebelum papan kekunci dihantar; kekunci semasa peralihan menu→permainan hilang. */
  const ready = () =>
    expect
      .poll(() => page.evaluate(() => window.__mks?.renderInfo()?.calls ?? 0), { timeout: 45_000 })
      .toBeGreaterThan(0);
  const action = async (label: string) => {
    if (isMobile) {
      await press(page.getByRole("button", { name: label, exact: true }));
      return;
    }
    await ready();
    await expect.poll(async () => (await state()).actionLabel).toBe(label);
    await page.keyboard.press("KeyE");
  };
  const move = async (check: () => Promise<void>, direction: 1 | -1) => {
    if (!isMobile) {
      const key = direction === 1 ? "KeyW" : "KeyS";
      await page.keyboard.down(key);
      try {
        await check();
      } finally {
        await page.keyboard.up(key);
      }
      return;
    }
    const cdp = await page.context().newCDPSession(page);
    try {
      // Memandu: pedal gas ke hadapan; brek yang dipijak semasa berhenti mengundur. Berjalan: kayu kawalan.
      const pedal = page.locator(direction > 0 ? ".touch-btn--gas" : ".touch-btn--brake");
      const box = await ((await pedal.count()) ? pedal : page.locator(".touch-stick")).boundingBox();
      if (!box) throw new Error("Kawalan sentuh tidak kelihatan");
      const x = box.x + box.width / 2;
      const y = box.y + box.height / 2;
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y - direction * 42 }] });
      await check();
    } finally {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await cdp.detach();
    }
  };
  /** Tunggu peralihan naik/turun selesai DAN kesannya berlaku: `onFoot` mesti sama dengan jangkaan. */
  const mounted = async (onFootAfter: boolean) => {
    await expect.poll(async () => (await state()).onFoot, { timeout: 15_000 }).toBe(onFootAfter);
    // Setiap bingkai dihadkan kepada 0.25 s masa permainan, jadi peralihan memanjang apabila SwiftShader sibuk.
    await expect.poll(async () => (await state()).motorTransition, { timeout: 45_000 }).toBeNull();
  };
  const stop = () => expect.poll(async () => (await state()).motorSpeed, { timeout: 15000 }).toBe(0);
  return {
    state,
    press,
    action,
    mounted,
    stop,
    forward: (check: () => Promise<void>) => move(check, 1),
    backward: (check: () => Promise<void>) => move(check, -1),
  };
}

test("basikal permulaan: muatan, HUD, kayuhan dan turun", async ({ page, isMobile }, info) => {
  // ~5 bingkai/s pada pelukis perisian: aliran ini mengambil 66 s walaupun mesin lapang.
  test.setTimeout(180_000);
  // Kurangkan kerja raster SwiftShader untuk ujian fizik; 640×360 juga saiz telefon melintang yang kecil.
  if (!capture) await page.setViewportSize({ width: 640, height: 360 });
  await start(page, isMobile);
  const { state, press, action, forward, mounted, stop } = controls(page, isMobile);
  const bike = requireModel("basikal");
  expect(await state()).toMatchObject({ activeVehicleId: bike.id, ownedVehicleIds: [bike.id], onFoot: true });
  await action("NAIK BASIKAL");
  await mounted(false);
  await action("TURUN BASIKAL");
  await mounted(true);
  await expect(page.getByRole("meter", { name: /Minyak|Bateri skuter/ })).toHaveCount(0);
  await page.evaluate(() => {
    const mks = window.__mks;
    if (!mks) throw new Error("window.__mks tidak tersedia");
    mks.goTo("zone-pickup-1");
  });
  await action("BUKA GUDANG");
  const panel = page.getByRole("region", { name: "Gudang: meja isihan" });
  await expect(panel.getByText(/Basikal: 0 parsel · 0\/10 kg · 0\/12 unit/)).toBeVisible();
  await press(panel.getByRole("button", { name: "Tutup" }));
  await page.evaluate(() => {
    const mks = window.__mks;
    if (!mks) throw new Error("window.__mks tidak tersedia");
    // Parkir trafik melalui antrean yang dibaca NPCTraffic; senarai sementara
    // yang dikosongkan oleh prepareVehicleRoute diisi semula pada bingkai berikutnya.
    mks.clearLane();
    mks.prepareVehicleRoute("jalan");
  });
  await forward(() => expect.poll(async () => (await state()).actionLabel).toBe("NAIK BASIKAL"));
  await action("NAIK BASIKAL");
  await mounted(false);
  expect((await state()).onFoot).toBe(false);
  await expect(page.getByText("Mengayuh basikal", { exact: true })).toBeVisible();
  await expect(page.getByRole("meter", { name: /Minyak|Bateri skuter/ })).toHaveCount(0);
  if (capture) await page.screenshot({ path: `${proof}/hud-basikal-${info.project.name}.png` });
  await forward(async () => {
    await expect.poll(async () => (await state()).motorSpeed, { timeout: 45_000 }).toBeGreaterThan(bike.topSpeed * 0.9);
    expect((await state()).motorSpeed).toBeLessThanOrEqual(bike.topSpeed);
  });
  await stop();
  await action("TURUN BASIKAL");
  await mounted(true);
  expect((await state()).onFoot).toBe(true);
});

test("Kapcai: beli, tukar, sekatan muatan, pam dan simpanan", async ({ page, isMobile }, info) => {
  test.setTimeout(240_000);
  await start(page, isMobile);
  const { state, press, action, forward, mounted, stop } = controls(page, isMobile);
  const kapcai = requireModel("kapcai-110");
  await page.evaluate(readSetup, 1000);
  await action("BUKA GUDANG");
  const panel = page.getByRole("region", { name: "Gudang: meja isihan" });
  const tab = (name: string) => panel.getByRole("button", { name, exact: true });
  await press(tab("Pengedar"));
  const last = tab("Beli Sport 250");
  const checkDealer = async (orientation: string) => {
    await last.scrollIntoViewIfNeeded();
    await expect(last).toBeInViewport({ ratio: 1 });
    expect(
      await last.evaluate((button) => {
        const { x, y, width, height } = button.getBoundingClientRect();
        return button.contains(document.elementFromPoint(x + width / 2, y + height / 2));
      }),
    ).toBe(true);
    if (capture) await page.screenshot({ path: `${proof}/pengedar-${orientation}.png` });
  };
  if (isMobile) {
    const portrait = page.viewportSize();
    if (!portrait) throw new Error("Saiz viewport tidak diketahui");
    await checkDealer("potret");
    await page.setViewportSize({ width: 640, height: 360 });
    await checkDealer("landskap");
    await page.setViewportSize(portrait);
  }
  await press(tab("Beli Kapcai 110"));
  expect(await state()).toMatchObject({
    money: 1000 - kapcai.price,
    activeVehicleId: kapcai.id,
    ownedVehicleIds: ["basikal", kapcai.id],
  });
  // Kenderaan baharu terus digunakan; bertukar ke basikal dan kembali masih boleh.
  await press(tab("Guna Basikal"));
  expect(await state()).toMatchObject({ activeVehicleId: "basikal" });
  await press(tab("Guna Kapcai 110"));
  expect(await state()).toMatchObject({ activeVehicleId: kapcai.id, motor: { x: 17, z: 10 } });
  await press(tab("Isihan"));
  await page.evaluate(() => {
    const mks = window.__mks;
    if (!mks) throw new Error("window.__mks tidak tersedia");
    mks.prepareWorkshopCargo();
  });
  const packet = panel.getByRole("listitem").filter({ hasText: /MSK-/ }).first();
  await press(packet.getByRole("button", { name: "Imbas", exact: true }));
  await press(packet.getByRole("button", { name: "Muat", exact: true }));
  expect((await state()).cargo).toHaveLength(1);
  await press(tab("Pengedar"));
  await press(tab("Guna Basikal"));
  await expect(panel.getByRole("status").filter({ hasText: "Kosongkan muatan dan tangan dahulu" })).toBeVisible();
  expect((await state()).activeVehicleId).toBe(kapcai.id);
  await press(tab("Tutup"));
  await page.evaluate(readFuelAndRoute, { fuel: 0, route: "pam" });
  const startX = (await state()).motor.x;
  // Kenderaan mati di jalan menawarkan bantuan; merangkak ke pam kekal sebagai pilihan percuma.
  await action("MINTA BANTUAN");
  await page.getByRole("button", { name: /^Tunggang perlahan/ }).click();
  await mounted(false);
  const meter = page.getByRole("meter", { name: "Minyak" });
  await expect(meter).toHaveAttribute("aria-valuenow", "0");
  if (capture) await page.screenshot({ path: `${proof}/hud-petrol-${info.project.name}.png` });
  await forward(async () => {
    // Masa dunia berjalan lebih perlahan daripada jam dinding apabila SwiftShader sibuk; laju disemak di bawah.
    await expect.poll(async () => (await state()).motor.x, { timeout: 45_000 }).toBeGreaterThan(startX + 5);
    expect((await state()).motorSpeed).toBeGreaterThan(1);
    expect((await state()).motorSpeed).toBeLessThanOrEqual(1.6);
  });
  await stop();
  await action("TURUN MOTOR");
  await mounted(true);
  const pump = page.getByRole("region", { name: "Isi minyak / Cas" });
  // Di sebelah motor walaupun sudah dalam kawasan parkir, E/tap mesti menaiki motor.
  await action("NAIK MOTOR");
  await mounted(false);
  await expect(pump).toHaveCount(0);
  await action("TURUN MOTOR");
  await mounted(true);
  if (capture) await page.screenshot({ path: `${proof}/stesen-${info.project.name}.png` });
  await page.evaluate(() => {
    const mks = window.__mks;
    if (!mks) throw new Error("window.__mks tidak tersedia");
    mks.parkAtPump();
  });
  const parked = (await state()).motor;
  await action("ISI MINYAK / CAS");
  expect((await state()).onFoot).toBe(true);
  await expect(pump.getByText(/Stesen Minyak Bandar/)).toBeVisible();
  const before = (await state()).money;
  if (before === null) throw new Error("Wang pemain tidak diketahui");
  const atPump = (await state()).pos;
  if (capture) await page.screenshot({ path: `${proof}/pam-${info.project.name}.png` });
  await press(pump.getByRole("button", { name: /^Isi minyak ·/ }));
  expect((await state()).money).toBeCloseTo(before - refillCost(kapcai, 0, kapcai.capacity), 2);
  const filled = (await state()).vehicle;
  if (!filled) throw new Error("Kenderaan aktif tidak diketahui");
  expect(filled.fuel).toBe(kapcai.capacity);
  // Panel mengecil menjadi jalur semasa minyak mengalir; pilihan kembali selepas animasinya tamat.
  await expect(pump.getByRole("button", { name: /^Isi minyak ·/ })).toBeDisabled({ timeout: 45_000 });
  expect((await state()).pos).toEqual(atPump);
  await press(pump.getByRole("button", { name: "Tutup" }));
  await expect(pump).toHaveCount(0);
  expect((await state()).motor).toEqual(parked);
  await action("NAIK MOTOR");
  await mounted(false);
  expect((await state()).motor).toEqual(parked);
  if (capture) await page.screenshot({ path: `${proof}/naik-di-pam-${info.project.name}.png` });
  // Pam padat dan blok di seberang jalan tidak memberi ruang memecut: laju penuh diukur di jalan raya.
  await page.evaluate(readFuelAndRoute, { fuel: kapcai.capacity, route: "jalan" });
  await page.evaluate(() => {
    window.__mks?.clearLane();
    window.__mks?.goToMotor();
  });
  await action("NAIK MOTOR");
  await mounted(false);
  await forward(async () => {
    await expect
      .poll(async () => (await state()).motorSpeed, { timeout: 80_000 })
      .toBeGreaterThan(kapcai.topSpeed * 0.9);
    if (capture) await page.screenshot({ path: `${proof}/laju-penuh-${info.project.name}.png` });
  });
  await page.reload({ waitUntil: "domcontentloaded" });
  await press(page.getByRole("button", { name: /Teruskan/ }));
  await expect.poll(() => page.evaluate(() => Boolean(window.__mks)), { timeout: 15_000 }).toBe(true);
  await expect.poll(state).toMatchObject({ activeVehicleId: kapcai.id, ownedVehicleIds: ["basikal", kapcai.id] });
});

test("Teruskan memulihkan skuter UUID daripada simpanan v1", async ({ page, isMobile }, info) => {
  await page.goto(`/?touch=${isMobile ? 1 : 0}`, { waitUntil: "domcontentloaded" });
  await page.evaluate(async () => {
    const id = "9eaa5296-6727-49ac-81a1-3d9b227af97b";
    const now = Date.now();
    const data = {
      version: 1,
      savedAt: now,
      player: {
        id: "kurir-v1",
        name: "Kurir Lama",
        level: 1,
        xp: 0,
        xpToNext: 100,
        reputation: 100,
        money: 240,
        totalDeliveries: 0,
        successfulDeliveries: 0,
        failedDeliveries: 0,
        totalEarnings: 0,
        currentVehicleId: id,
        unlockedAreas: ["bandar"],
        createdAt: now,
        updatedAt: now,
      },
      vehicles: [
        {
          id,
          name: "Gen-2 Matic",
          type: "matic",
          price: 650,
          condition: 100,
          fuel: 3.2,
          currentLocation: "bandar",
          unlocked: true,
          owned: true,
          specs: {
            maxSpeed: 25,
            acceleration: 0.8,
            handling: 0.8,
            fuelCapacity: 8,
            cargoCapacity: 32,
            cargoWeight: 25,
            fuelEfficiency: 0.25,
            durability: 100,
          },
        },
      ],
      settings: {
        soundEnabled: false,
        musicVolume: 0,
        sfxVolume: 0,
        ambientVolume: 0,
        graphicsPreset: "low",
        shadowQuality: "none",
        textureQuality: "low",
        drawDistance: 100,
        trafficDensity: 0,
        fontScale: 1,
        colorblindMode: false,
        highContrast: false,
        reducedMotion: false,
        telemetryEnabled: false,
      },
      world: { pos: { x: 2, z: -66 }, onFoot: true, motor: { x: 2, z: -65, heading: 0 } },
      session: { phase: "idle", inbound: [], cargo: [], targets: {}, manifest: null, tally: { earned: 0, xp: 0 } },
    };
    const request = indexedDB.open("misikurir-db", 2);
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      request.onupgradeneeded = () => request.result.createObjectStore("saves", { keyPath: "id" });
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction("saves", "readwrite");
        tx.oncomplete = () => resolve();
        tx.onabort = () => reject(tx.error);
        tx.objectStore("saves").put({ id: "current", data });
      });
    } finally {
      db.close();
    }
  });
  await page.reload({ waitUntil: "domcontentloaded" });
  const { state, press, action, mounted } = controls(page, isMobile);
  await press(page.getByRole("button", { name: /Teruskan/ }));
  await expect.poll(() => page.evaluate(() => Boolean(window.__mks)), { timeout: 15_000 }).toBe(true);
  await expect.poll(state).toMatchObject({
    activeVehicleId: "gen-2-matic",
    ownedVehicleIds: ["basikal", "gen-2-matic"],
    vehicle: { fuel: 3.2, fuelCapacity: 8, energy: "elektrik" },
    scooter: { cargoLevel: 2 },
  });
  await action("NAIK MOTOR");
  await mounted(false);
  await expect(page.getByRole("meter", { name: "Bateri skuter" })).toHaveAttribute("aria-valuenow", "40");
  if (capture) await page.screenshot({ path: `${proof}/hud-elektrik-${info.project.name}.png` });
});
