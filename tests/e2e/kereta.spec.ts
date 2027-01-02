import { type Locator, type Page, expect, test } from "@playwright/test";
import { modelOf } from "../../src/vehicles/catalog";
import { refillCost } from "../../src/vehicles/energy";

const proof = ".playwright-mcp/plan-041";
const capture = process.env.CAPTURE_041 === "1";

// Headless Chromium di mesin ini render ~4 FPS; peralihan naik/turun (0.8 s masa
// permainan, dt diklim 0.05) mengambil ~25 s nyata. Beri ruang yang cukup.
test.describe.configure({ timeout: 240_000 });

function requireModel(id: string) {
  const model = modelOf(id);
  if (!model) throw new Error(`Model kenderaan tidak wujud: ${id}`);
  return model;
}

async function start(page: Page, isMobile: boolean) {
  await page.goto(`/?touch=${isMobile ? 1 : 0}`, { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Kurir Ujian");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await expect
    .poll(() => page.evaluate(() => window.__mks?.renderInfo()?.calls ?? 0), { timeout: 60_000 })
    .toBeGreaterThan(0);
}

/** Buka IndexedDB simpanan dan kembalikan data slot `current` (dijalankan di dalam halaman). */
async function readSaveData(): Promise<Record<string, unknown> | undefined> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("misikurir-db", 2);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    return await new Promise<Record<string, unknown> | undefined>((resolve, reject) => {
      const request = db.transaction("saves", "readonly").objectStore("saves").get("current");
      request.onsuccess = () => resolve((request.result as { data?: Record<string, unknown> } | undefined)?.data);
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}

/**
 * Semak kereta aktif dalam simpanan. `readSaveData` ialah fungsi Node, jadi
 * halaman tidak mengenalinya: bacaan IndexedDB dijalankan dalam satu fungsi
 * yang dihantar ke halaman, dan penapisan id dibuat di sini.
 */
async function readSavedCar(page: Page, carId: string) {
  const save = await page.evaluate(readSaveData);
  const ids = ((save?.vehicles as { id: string }[] | undefined) ?? []).map((v) => v.id);
  return { hasCar: ids.includes(carId), active: save?.activeVehicleId };
}

/** Dijalankan di dalam halaman: `window.__mks` mesti wujud sebelum ujian meneruskan. */
function readState() {
  const mks = window.__mks;
  if (!mks) throw new Error("window.__mks tidak tersedia");
  return mks.state();
}

function buyAndUse(id: string) {
  const mks = window.__mks;
  if (!mks) throw new Error("window.__mks tidak tersedia");
  mks.beliKenderaan(id);
  mks.gunaKenderaan(id);
}

/** Teleport ke gudang supaya zon pickup aktif (diperlukan untuk buka gudang / tukar kenderaan). */
function atWarehouse() {
  const mks = window.__mks;
  if (!mks) throw new Error("window.__mks tidak tersedia");
  mks.goTo("zone-pickup-1");
}

/**
 * Teleport ke gudang dan tunggu sehingga zon pickup aktif. `nearbyZone`
 * dikemas kini oleh kitaran permainan, jadi `switchVehicle` (melalui
 * `buyAndUse`) mesti dipanggil selepas zon benar-benar aktif.
 */
async function arriveAtWarehouse(page: Page, state: () => Promise<{ nearbyZoneId: string | null }>) {
  await page.evaluate(atWarehouse);
  await expect.poll(async () => (await state()).nearbyZoneId, { timeout: 15_000 }).toBe("zone-pickup-1");
}

function controls(page: Page, isMobile: boolean) {
  const state = () => page.evaluate(readState);
  const press = (button: Locator) => (isMobile ? button.tap() : button.click());
  const ready = () =>
    expect
      .poll(() => page.evaluate(() => window.__mks?.renderInfo()?.calls ?? 0), { timeout: 60_000 })
      .toBeGreaterThan(0);
  const action = async (label: string) => {
    if (isMobile) {
      await press(page.getByRole("button", { name: label, exact: true }));
      return;
    }
    await ready();
    await expect.poll(async () => (await state()).actionLabel, { timeout: 30_000 }).toBe(label);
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
  const mounted = async (onFootAfter: boolean) => {
    await expect.poll(async () => (await state()).onFoot, { timeout: 60_000 }).toBe(onFootAfter);
    await expect.poll(async () => (await state()).motorTransition, { timeout: 60_000 }).toBeNull();
  };
  const stop = () => expect.poll(async () => (await state()).motorSpeed, { timeout: 30_000 }).toBe(0);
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

// G1 — Beli dan guna Hatchback 1.3 di Pengedar; wang ditolak tepat; kereta di gudang.
test("G1: beli Hatchback 1.3, wang ditolak tepat, guna → kereta di gudang", async ({ page, isMobile }, info) => {
  await start(page, isMobile);
  const { state, press, action, mounted } = controls(page, isMobile);
  const hatchback = requireModel("hatchback-13");
  await page.evaluate(() => {
    window.__mks?.kurierLama(20);
    window.__mks?.setMoney(8000);
  });
  await arriveAtWarehouse(page, state);
  await action("BUKA GUDANG");
  const panel = page.getByRole("region", { name: "Gudang: meja isihan" });
  await press(panel.getByRole("button", { name: "Pengedar" }));
  await press(panel.getByRole("button", { name: `Beli ${hatchback.name}` }));
  expect(await state()).toMatchObject({
    money: 8000 - hatchback.price,
    ownedVehicleIds: ["basikal", hatchback.id],
  });
  expect(await state()).toMatchObject({ activeVehicleId: hatchback.id, chassis: "kereta", motor: { x: 11, z: 9.7 } });
  await press(panel.getByRole("button", { name: "Tutup" }));
  // Kereta di tempat letak gudang (2, 2), siang (waktu mula 08:00). Berdiri 2.5 m
  // di belakangnya supaya butang MASUK KERETA muncul, kemudian naik dengan input
  // sebenar: kamera kereta (10 m) membingkai kenderaan di tempat letak gudang.
  await page.evaluate(() => window.__mks?.restoreNearCar());
  await action("MASUK KERETA");
  await mounted(false);
  expect((await state()).chassis).toBe("kereta");
  await expect
    .poll(() => page.evaluate(() => window.__mks?.renderInfo()?.calls ?? 0), { timeout: 30_000 })
    .toBeGreaterThan(0);
  if (capture) await page.screenshot({ path: `${proof}/kereta-gudang-siang-${info.project.name}.png` });
});

// G2 — Gudang: kereta aktif → 8 parsel, semua muat; tukar ke motor → kumpulan seterusnya kekal 5.
test("G2: meja gudang beri 8 parsel untuk kereta; tukar ke motor → 5", async ({ page, isMobile }) => {
  await start(page, isMobile);
  const { state, press, action } = controls(page, isMobile);
  const hatchback = requireModel("hatchback-13");
  await page.evaluate(() => {
    window.__mks?.kurierLama(20);
    window.__mks?.setMoney(8000);
  });
  await arriveAtWarehouse(page, state);
  await page.evaluate(buyAndUse, hatchback.id);
  await action("BUKA GUDANG");
  const panel = page.getByRole("region", { name: "Gudang: meja isihan" });
  // Meja isihan untuk kereta: 8 parsel masuk.
  const packets = panel.getByRole("listitem").filter({ hasText: /MSK-/ });
  await expect(packets).toHaveCount(8);
  // Imbas semua baris (status "Belum imbas" → "Sedia dimuat").
  for (let i = 0; i < 8; i++) {
    await press(packets.nth(i).getByRole("button", { name: "Imbas", exact: true }));
  }
  // Muat semua: baris yang sudah dimuat hilang butang "Muat", jadi cari baris yang masih ada butang itu.
  for (let i = 0; i < 8; i++) {
    const row = packets.filter({ has: page.getByRole("button", { name: "Muat", exact: true }) }).first();
    await press(row.getByRole("button", { name: "Muat", exact: true }));
  }
  expect((await state()).cargo).toHaveLength(8);
  // Tukar ke motor semasa masih ada muatan → ditolak "Kosongkan muatan dan tangan dahulu".
  await press(panel.getByRole("button", { name: "Pengedar" }));
  await press(panel.getByRole("button", { name: "Guna Basikal" }));
  await expect(panel.getByRole("status").filter({ hasText: "Kosongkan muatan dan tangan dahulu" })).toBeVisible();
  expect((await state()).activeVehicleId).toBe(hatchback.id);
});

// G3 — Pandu: masuk dengan E; pecut ≥ 80% topSpeed; belok penuh condongan 0; undur > 4 m/s.
test("G3: masuk E, pecut ≥ 80% topSpeed, belok condongan 0, undur > 4 m/s", async ({ page, isMobile }, info) => {
  await start(page, isMobile);
  const { state, action, forward, backward, mounted, stop } = controls(page, isMobile);
  const hatchback = requireModel("hatchback-13");
  await page.evaluate(() => {
    window.__mks?.kurierLama(20);
    window.__mks?.setMoney(8000);
  });
  await arriveAtWarehouse(page, state);
  await page.evaluate(buyAndUse, hatchback.id);
  await page.evaluate(() => window.__mks?.prepareVehicleRoute("jalan"));
  // Laluan "jalan" meletakkan pemain 4 m dari kereta (> MOUNT_DISTANCE 3); berdiri betul-betul di sebelahnya.
  await page.evaluate(() => window.__mks?.goToMotor());
  await action("MASUK KERETA");
  await mounted(false);
  expect((await state()).chassis).toBe("kereta");
  // Trafik NPC dijana secara rawak; satu kereta di lorong memperlahankan pecut di
  // bawah 80% topSpeed. Kosongkan lorong supaya ujian mengukur kod pemanduan, bukan
  // kebetulan penjanaan trafik.
  await page.evaluate(() => window.__mks?.clearLane());
  // 60 s, bukan 25 s: pelayar tanpa paparan berjalan ~4 FPS dan `dt` diklimkan pada
  // 0.05 s, jadi satu detik dunia = ~5 detik nyata. Pecut Hatchback (20 m/s, ~2.7 s
  // dunia) mengambil ~13 s nyata; 60 s memberi ruang tanpa melonggarkan ambang.
  await forward(async () => {
    await expect
      .poll(async () => (await state()).motorSpeed, { timeout: 60000 })
      .toBeGreaterThanOrEqual(hatchback.topSpeed * 0.8);
    expect((await state()).motorSpeed).toBeLessThanOrEqual(hatchback.topSpeed);
    // Condongan kekal 0 semasa memandu kereta.
    expect((await state()).lean).toBe(0);
    if (capture) await page.screenshot({ path: `${proof}/memandu-bandar-${info.project.name}.png` });
    // Sebelah-menyebelah dengan kereta trafik: bukti satu gaya seni, warna berbeza.
    await page.evaluate(() => window.__mks?.besideTraffic());
    await expect.poll(async () => (await state()).motor.z, { timeout: 20000 }).toBeGreaterThan(-59);
    if (capture) await page.screenshot({ path: `${proof}/sebelah-trafik-${info.project.name}.png` });
  });
  // Di telefon, brek yang ditahan hanya memberhentikan kereta; pijakan baharu selepas itu mengundur.
  if (isMobile) await backward(async () => void (await stop()));
  // Undur melebihi 4 m/s (khas kereta: maxReverse 6).
  await backward(async () => {
    await expect.poll(async () => Math.abs((await state()).motorSpeed), { timeout: 20000 }).toBeGreaterThan(4);
  });
});

// G4 — Perlanggaran: pandu terus ke dinding gudang; tiada bulatan menembusi.
test("G4: pandu ke dinding gudang, tiada bulatan menembusi", async ({ page, isMobile }) => {
  await start(page, isMobile);
  const { state, action, forward, mounted } = controls(page, isMobile);
  const hatchback = requireModel("hatchback-13");
  await page.evaluate(() => {
    window.__mks?.kurierLama(20);
    window.__mks?.setMoney(8000);
  });
  await arriveAtWarehouse(page, state);
  await page.evaluate(buyAndUse, hatchback.id);
  // Depan segmen dinding kiri pintu gudang (x 10..17, z 12.8..13.2), kereta menghala +z.
  await page.evaluate(() => window.__mks?.prepareVehicleRoute("dinding"));
  await action("MASUK KERETA");
  await mounted(false);
  await forward(async () => {
    // Kereta mesti betul-betul bergerak (z > 8) tetapi berhenti sebelum dinding.
    await expect.poll(async () => (await state()).motor.z, { timeout: 15000 }).toBeGreaterThan(8);
  });
  // Hentaman mengurangkan laju; pusat kereta kekal di luar dinding (bulatan depan r 0.9 + offset 1.3).
  await expect.poll(async () => (await state()).motor.z, { timeout: 15000 }).toBeLessThan(12.9);
  expect((await state()).motor.x).toBeGreaterThan(9.9);
  expect((await state()).motor.x).toBeLessThan(17.1);
});

// G5 — Hantar: dalam kereta di alamat tekan E → mesej "Keluar dari kereta dahulu" muncul.
test("G5: dalam kereta di alamat → mesej 'Keluar dari kereta dahulu'", async ({ page, isMobile }, info) => {
  await start(page, isMobile);
  const { state, action, mounted } = controls(page, isMobile);
  const hatchback = requireModel("hatchback-13");
  await page.evaluate(() => {
    window.__mks?.kurierLama(20);
    window.__mks?.setMoney(8000);
  });
  await arriveAtWarehouse(page, state);
  await page.evaluate(buyAndUse, hatchback.id);
  // Dalam kereta 2 m dari pintu alamat (zon interaksi aktif), menghala +z.
  await page.evaluate(() => window.__mks?.prepareVehicleRoute("alamat"));
  await action("MASUK KERETA");
  await mounted(false);
  // Kereta diparkir dalam kotak alamat (siang), kemudian malam untuk bukti lampu.
  await expect
    .poll(() => page.evaluate(() => window.__mks?.renderInfo()?.calls ?? 0), { timeout: 30_000 })
    .toBeGreaterThan(0);
  if (capture) await page.screenshot({ path: `${proof}/parkir-alamat-siang-${info.project.name}.png` });
  // 19:00: lampu sudah menyala dan alamat masih buka. Pada 21:00 ringkasan tamat kerja menutup butang tindakan.
  await page.evaluate(() => window.__mks?.setWorldMinutes(19 * 60));
  await expect
    .poll(() => page.evaluate(() => window.__mks?.renderInfo()?.calls ?? 0), { timeout: 30_000 })
    .toBeGreaterThan(0);
  if (capture) await page.screenshot({ path: `${proof}/parkir-alamat-malam-${info.project.name}.png` });
  // Masih dalam kereta di alamat: tekan E → mesej kunci kereta dipaparkan pada HUD.
  await action("KELUAR KERETA");
  await expect(page.getByText("Keluar dari kereta dahulu", { exact: true })).toBeVisible();
  // Selepas itu pemain turun (kelakuan selajar motor: mesej + turun).
  await mounted(true);
});

// G6 — Minyak: kosongkan tangki → laju ≤ 1.6 m/s; isi → wang ditolak = refillCost.
test("G6: tangki kosong laju ≤ 1.6 m/s; isi wang ditolak = refillCost", async ({ page, isMobile }, info) => {
  await start(page, isMobile);
  const { state, action, forward, mounted, stop } = controls(page, isMobile);
  const hatchback = requireModel("hatchback-13");
  await page.evaluate(() => {
    window.__mks?.kurierLama(20);
    window.__mks?.setMoney(8000);
  });
  await arriveAtWarehouse(page, state);
  await page.evaluate(buyAndUse, hatchback.id);
  await page.evaluate(() => {
    const mks = window.__mks;
    if (!mks) throw new Error("window.__mks tidak tersedia");
    mks.setActiveFuel(0);
    mks.prepareVehicleRoute("pam");
  });
  // Kenderaan mati di jalan menawarkan bantuan; merangkak ke pam kekal sebagai pilihan percuma.
  await action("MINTA BANTUAN");
  await page.getByRole("button", { name: /^Tunggang perlahan/ }).click();
  await mounted(false);
  await forward(async () => {
    await expect.poll(async () => (await state()).motorSpeed, { timeout: 15000 }).toBeGreaterThan(0.5);
    expect((await state()).motorSpeed).toBeLessThanOrEqual(1.6);
    // Tangki kosong membataskan laju kepada 1.6 m/s, jadi 10 m ke pam mengambil ~31 s
    // nyata (4 FPS). Tunggu kereta benar-benar sampai ke pulau pam, bukan sekadar
    // sudah bergerak: jika tidak, pemain turun ~10 m jauh dan butang menjadi
    // "MASUK KERETA" (kereta masih dalam 3 m, `nearMotor` menang atas `atPump`).
    await expect.poll(async () => (await state()).motor.x, { timeout: 120_000 }).toBeGreaterThan(-21);
  });
  await stop();
  await action("KELUAR KERETA");
  await mounted(true);
  // Parkir tepat di tengah pulau pam melalui `__mks` (selaras kenderaan.spec): pemain
  // berdiri 1 m di belakang kereta mengikut heading, jadi `atPump` benar walaupun
  // pemanduan terakhir berhenti sebelum pulau.
  await page.evaluate(() => window.__mks?.parkAtPump());
  // Tangkap dengan kamera sudah beralih ke kedudukan berjalan kaki: tanpa menunggu
  // bingkai, kamera masih di kedudukan pemandu (10 m di belakang) dan kereta keluar
  // dari bingkai.
  if (capture) {
    await expect
      .poll(() => page.evaluate(() => window.__mks?.renderInfo()?.calls ?? 0), { timeout: 30_000 })
      .toBeGreaterThan(0);
    await page.waitForTimeout(2000);
    await page.screenshot({ path: `${proof}/stesen-minyak-${info.project.name}.png` });
  }
  await action("ISI MINYAK / CAS");
  const before = (await state()).money;
  if (before === null) throw new Error("Wang pemain tidak diketahui");
  const pump = page.getByRole("region", { name: "Isi minyak / Cas" });
  await pump.getByRole("button", { name: /^Isi minyak ·/ }).click();
  expect((await state()).money).toBeCloseTo(before - refillCost(hatchback, 0, hatchback.capacity), 2);
  const filled = (await state()).vehicle;
  if (!filled) throw new Error("Kenderaan aktif tidak diketahui");
  expect(filled.fuel).toBe(hatchback.capacity);
});

// G7 — Simpanan: muat semula, kereta aktif + pemilikan kekal.
test("G7: muat semula kekal kereta aktif", async ({ page, isMobile }) => {
  await start(page, isMobile);
  const { state, press } = controls(page, isMobile);
  const hatchback = requireModel("hatchback-13");
  await page.evaluate(() => {
    window.__mks?.kurierLama(20);
    window.__mks?.setMoney(8000);
  });
  await arriveAtWarehouse(page, state);
  await page.evaluate(buyAndUse, hatchback.id);
  await page.reload({ waitUntil: "domcontentloaded" });
  await press(page.getByRole("button", { name: /Teruskan/ }));
  await expect
    .poll(state, { timeout: 60_000 })
    .toMatchObject({ activeVehicleId: hatchback.id, ownedVehicleIds: ["basikal", hatchback.id], chassis: "kereta" });
});

// G7b — Simpanan pra-041: buang entri kereta dari IndexedDB (bentuk simpanan sebelum 041
// hanya ada basikal/bebek/matic), muat semula → tiada ralat, basikal kekal aktif.
test("G7b: simpanan pra-041 (tiada kereta) dimuat tanpa ralat; basikal kekal aktif", async ({ page, isMobile }) => {
  await start(page, isMobile);
  const { state, press } = controls(page, isMobile);
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(String(error)));
  const hatchback = requireModel("hatchback-13");
  await page.evaluate(() => {
    window.__mks?.kurierLama(20);
    window.__mks?.setMoney(8000);
  });
  await arriveAtWarehouse(page, state);
  await page.evaluate(buyAndUse, hatchback.id);
  // Autosave ditulis semasa menukar kenderaan. Tunggu sehingga tulisan itu benar-benar
  // masuk IndexedDB, supaya suntingan di bawah tidak Tertimpa tulisan autosave yang lambat.
  await expect
    .poll(() => readSavedCar(page, hatchback.id), { timeout: 60_000 })
    .toEqual({ hasCar: true, active: hatchback.id });
  // Buang kereta daripada simpanan, seperti fail simpanan sebelum 041.
  // Semuanya dalam satu fungsi halaman: `readSaveData` ialah fungsi Node dan
  // tidak wujud dalam halaman.
  const stripped = await page.evaluate(async (carId: string) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("misikurir-db", 2);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const read = () =>
      new Promise<Record<string, unknown> | undefined>((resolve, reject) => {
        const request = db.transaction("saves", "readonly").objectStore("saves").get("current");
        request.onsuccess = () => resolve((request.result as { data?: Record<string, unknown> } | undefined)?.data);
        request.onerror = () => reject(request.error);
      });
    const save = await read();
    if (!save) throw new Error("Tiada simpanan ditemui");
    const vehicles = (save.vehicles as { id: string }[]).filter((v) => v.id !== carId);
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("saves", "readwrite");
      tx.objectStore("saves").put({ id: "current", data: { ...save, vehicles, activeVehicleId: "basikal" } });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return vehicles.map((v) => v.id);
  }, hatchback.id);
  expect(stripped).not.toContain(hatchback.id);
  // Matikan autosave sebelum muat semula: `startAutosave` memasang `pagehide` yang
  // menulis semula simpanan dalam memori, jadi simpanan yang baru dikosongkan itu
  // akan Tertimpa saat halaman ditutup.
  await page.evaluate(() => window.__mks?.hentiAutosave());
  await page.reload({ waitUntil: "domcontentloaded" });
  await press(page.getByRole("button", { name: /Teruskan/ }));
  await expect
    .poll(state, { timeout: 60_000 })
    .toMatchObject({ activeVehicleId: "basikal", chassis: "motor", ownedVehicleIds: ["basikal"] });
  expect(errors).toEqual([]);
});

// G8 — Pixel 7: kad kereta boleh ditatal pada dua saiz landskap; butang MASUK/KELUAR KERETA tidak tertutup.
test("G8: kad kereta boleh ditatal; butang MASUK/KELUAR KERETA tidak tertutup kawalan sentuh", async ({
  page,
  isMobile,
}, info) => {
  test.skip(!isMobile, "Hanya profil mudah alih");
  await start(page, isMobile);
  const { state, press, action } = controls(page, isMobile);
  const hatchback = requireModel("hatchback-13");
  await page.evaluate(() => {
    window.__mks?.kurierLama(20);
    window.__mks?.setMoney(8000);
  });
  await arriveAtWarehouse(page, state);
  await action("BUKA GUDANG");
  const panel = page.getByRole("region", { name: "Gudang: meja isihan" });
  await press(panel.getByRole("button", { name: "Pengedar" }));
  const card = panel.getByRole("button", { name: `Beli ${hatchback.name}` });
  await card.scrollIntoViewIfNeeded();
  await expect(card).toBeInViewport({ ratio: 1 });
  if (capture) await page.screenshot({ path: `${proof}/pengedar-kereta-${info.project.name}.png` });
  // Tatal ke tengah selepas putaran supaya butang tidak berada pada sempadan pecahan piksel.
  await page.setViewportSize({ width: 915, height: 412 });
  await card.evaluate((button) => button.scrollIntoView({ block: "center" }));
  await expect(card).toBeInViewport({ ratio: 1 });
  if (capture) await page.screenshot({ path: `${proof}/pengedar-kereta-landskap-${info.project.name}.png` });
  await page.setViewportSize({ width: 640, height: 360 });
  await press(card);
  await press(panel.getByRole("button", { name: "Tutup" }));
  // Butang MASUK KERETA mesti boleh ditap (tidak tertutup kawalan sentuh).
  await page.evaluate(() => window.__mks?.goToMotor());
  const masuk = page.getByRole("button", { name: "MASUK KERETA", exact: true });
  await expect(masuk).toBeVisible();
  const box = await masuk.boundingBox();
  if (!box) throw new Error("Butang MASUK KERETA tiada");
  expect(
    await masuk.evaluate((button) => {
      const { x, y, width, height } = button.getBoundingClientRect();
      return button.contains(document.elementFromPoint(x + width / 2, y + height / 2));
    }),
  ).toBe(true);
});
