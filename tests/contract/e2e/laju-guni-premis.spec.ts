/**
 * E2E Pelan 049b — kamera tidak naik ke atas kepala bila laju, guni muat semua parsel dan dipeluk, teks lari
 * jujur semasa membawa barang, penerima ikut premis.
 * Ditulis oleh perancang. C9 TIDAK boleh menyunting fail ini.
 *
 * Punca (disahkan perancang pada master f5bac46, 2026-12-14):
 * - `CameraFollow.tsx`: sasaran kamera = kenderaan − arah·(jarak − 0.32·v). Pada 25 m/s anjakan 8 m hampir
 *   memadam jarak 10 m → kamera ~2–3 m di belakang tetapi 5 m tinggi → pandangan dari atas kepala (041c).
 *   Kontrak 049a hanya menguji kamera semasa kenderaan berhenti.
 * - Guni (≥ 4 parsel) dilukis ~0.42 × 0.43 m — separuh tinggi tindanan 3 kotak (0.42 × 0.81 m); tangan
 *   memegang sisi belakang guni di paras pinggang.
 * - HUD "Tahan Shift untuk lari" / butang "Lari" kekal aktif walaupun larian ditolak semasa membawa barang.
 *
 * API dev dituntut (`src/dev/test-api.ts` / `src/dev/render-info.tsx`, DEV sahaja):
 * - `prepareCarry(count: number): void` — pemain berjalan kaki di luar gudang (bebas halangan), sesi
 *   `delivering` dengan `count` parsel biasa (bukan pukal) di tangan; `count = 0` → tangan kosong.
 * - `carryInfo()` → `null` jika tiada barang kelihatan di tangan, jika tidak:
 *   `{ kind: "box" | "stack" | "sack" | "bulk"; size: { w; h; d }; center: { y; z }; hip; shoulder;
 *      handGap: { left; right } }` — `size` = kotak sempadan (AABB) mesh barang yang kelihatan dalam paksi
 *   tempatan pemain (m); `center.y` = tinggi pusat AABB dari tapak kaki; `center.z` = jarak pusat ke hadapan
 *   pinggul (+ = hadapan); `hip`/`shoulder` = tinggi tulang pinggul/bahu dari tapak kaki; `handGap` = jarak
 *   tulang `tangan-1`/`tangan--1` ke permukaan AABB itu (0 jika di dalam).
 * - `receiverInfo(zoneId: string): { outfit: string } | null` — kumpulan `penerima-<zoneId>` dalam babak;
 *   `outfit` dibaca daripada objek anak bernama `pakaian-<outfit>` (`"biasa"` jika tiada objek pakaian).
 * `state()`, `cameraInfo()`, `goTo`, `goToMotor`, `prepareVehicleRoute`, `beliKenderaan`, `gunaKenderaan`,
 * `setMoney`, `clearLane`, `finishMotorTransition`, `previewHandover` sedia ada.
 */
import { type Page, expect, test } from "@playwright/test";

type Cam = { x: number; y: number; z: number; fov: number; aspect: number };
type Carry = {
  kind: "box" | "stack" | "sack" | "bulk";
  size: { w: number; h: number; d: number };
  center: { y: number; z: number };
  hip: number;
  shoulder: number;
  handGap: { left: number; right: number };
} | null;
type MksState = {
  onFoot: boolean;
  nearbyZoneId: string | null;
  motor: { x: number; z: number; heading: number };
  motorSpeed: number;
  carry: string[];
};
type Api = {
  state(): MksState;
  cameraInfo(): Cam;
  goTo(zone: string): void;
  goToMotor(): void;
  prepareVehicleRoute(route: "jalan" | "pam" | "dinding" | "alamat"): void;
  beliKenderaan(id: string): void;
  gunaKenderaan(id: string): void;
  kurierLama(level: number): void;
  setMoney(amount: number): void;
  clearLane(): void;
  finishMotorTransition(): void;
  previewHandover(zoneId: string): void;
  prepareCarry(count: number): void;
  carryInfo(): Carry;
  receiverInfo(zoneId: string): { outfit: string } | null;
};
const api = <T>(page: Page, fn: (a: Api) => T) =>
  page.evaluate(`(${fn.toString()})(window.__mks)`) as Promise<Awaited<T>>;
const state = (page: Page) => api(page, (a) => a.state());
const carry = (page: Page) => api(page, (a) => a.carryInfo());
const volume = (c: NonNullable<Carry>) => c.size.w * c.size.h * c.size.d;

async function newGame(page: Page, touch: boolean) {
  await page.goto(touch ? "/?touch=1" : "/?touch=0");
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Laju");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await expect
    .poll(() => page.evaluate(() => window.__mks?.renderInfo()?.calls ?? 0), { timeout: 60_000 })
    .toBeGreaterThan(0);
}

async function holdCarry(page: Page, count: number) {
  await page.evaluate((n) => (window.__mks as unknown as Api).prepareCarry(n), count);
  await expect.poll(async () => (await state(page)).carry.length, { timeout: 10_000 }).toBe(count);
  await page.waitForTimeout(800);
}

for (const [vehicle, base] of [
  ["gen-2-matic", 4.1],
  ["hatchback-13", 10],
] as const) {
  test(`${vehicle} pada ≥ 15 m/s: kamera kekal di belakang (≥ ${(0.85 * base).toFixed(1)} m), sudut tunduk ≤ 32°`, async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "papan kekunci: desktop sahaja");
    await newGame(page, false);
    await page.evaluate(() => {
      window.__mks?.kurierLama(20);
      window.__mks?.setMoney(999_999);
      window.__mks?.goTo("zone-pickup-1");
    });
    await expect.poll(async () => (await state(page)).nearbyZoneId, { timeout: 15_000 }).toBe("zone-pickup-1");
    await page.evaluate((v) => {
      const mks = window.__mks as unknown as Api;
      mks.beliKenderaan(v);
      mks.gunaKenderaan(v);
      mks.prepareVehicleRoute("jalan");
      mks.goToMotor();
    }, vehicle);
    await page.keyboard.press("KeyE");
    await expect.poll(async () => (await state(page)).onFoot, { timeout: 30_000 }).toBe(false);
    await api(page, (a) => a.finishMotorTransition());
    await api(page, (a) => a.clearLane());
    await page.keyboard.down("KeyW");
    try {
      await expect.poll(async () => (await state(page)).motorSpeed, { timeout: 60_000 }).toBeGreaterThanOrEqual(15);
      await page.waitForTimeout(600);
      for (let i = 0; i < 5; i++) {
        // Pindaan perancang 2026-12-14: baca kenderaan dan kamera dalam SATU evaluate (bingkai sama).
        // Dua evaluate berasingan membenarkan beberapa bingkai berlalu di bawah beban suite penuh; pada
        // 20 m/s jeda 0.25 s = 5 m palsu (C9 086177d: "jarak 3.48 m tunduk 47.4°", lulus bila diasingkan).
        const { s, c } = await api(page, (a) => ({ s: a.state(), c: a.cameraInfo() }));
        const back = Math.hypot(c.x - s.motor.x, c.z - s.motor.z);
        const pitch = (Math.atan2(c.y - 1, back) * 180) / Math.PI;
        const label = `v=${s.motorSpeed.toFixed(1)} m/s jarak ${back.toFixed(2)} m tunduk ${pitch.toFixed(1)}°`;
        expect(back, label).toBeGreaterThanOrEqual(0.85 * base);
        expect(back, label).toBeLessThanOrEqual(16);
        expect(pitch, label).toBeLessThanOrEqual(32);
        await page.waitForTimeout(250);
      }
    } finally {
      await page.keyboard.up("KeyW");
    }
  });
}

test("guni (≥ 4 parsel) lebih besar daripada tindanan 3 kotak, membesar ikut bilangan, dipeluk di hadapan", async ({
  page,
  isMobile,
}) => {
  await newGame(page, isMobile);
  await holdCarry(page, 3);
  const stack = await carry(page);
  expect(stack?.kind).toBe("stack");
  await holdCarry(page, 4);
  const four = await carry(page);
  expect(four?.kind).toBe("sack");
  await holdCarry(page, 8);
  const eight = await carry(page);
  expect(eight?.kind).toBe("sack");
  if (!stack || !four || !eight) return;
  expect(volume(four), "guni 4 ≥ 4/3 tindanan 3").toBeGreaterThanOrEqual((4 / 3) * volume(stack));
  expect(four.size.w, "guni tidak lebih sempit daripada kotak").toBeGreaterThanOrEqual(stack.size.w);
  expect(volume(eight), "guni 8 ≥ guni 4").toBeGreaterThanOrEqual(volume(four));
  expect(eight.size.w, "guni tidak melebihi 0.9 m lebar").toBeLessThanOrEqual(0.9);
  for (const [name, c] of [
    ["guni 4", four],
    ["guni 8", eight],
  ] as const) {
    const pose = `${name}: pusat y ${c.center.y.toFixed(2)} (pinggul ${c.hip.toFixed(2)}, bahu ${c.shoulder.toFixed(2)}) z ${c.center.z.toFixed(2)}`;
    expect(c.center.y, pose).toBeGreaterThanOrEqual(c.hip);
    expect(c.center.y, pose).toBeLessThanOrEqual(c.shoulder);
    expect(c.center.z, pose).toBeGreaterThan(0);
    expect(c.handGap.left, `${name}: tangan kiri`).toBeLessThanOrEqual(0.06);
    expect(c.handGap.right, `${name}: tangan kanan`).toBeLessThanOrEqual(0.06);
  }
});

test("teks lari jujur semasa membawa barang; butang Lari sentuh dimatikan", async ({ page, isMobile }) => {
  await newGame(page, isMobile);
  const idle = isMobile ? "Tahan Lari" : "Tahan Shift untuk lari";
  const carrying = "Membawa barang: tidak boleh lari";
  await holdCarry(page, 0);
  await expect(page.getByText(idle, { exact: true })).toBeVisible();
  if (isMobile) await expect(page.getByRole("button", { name: "Lari", exact: true })).toBeEnabled();
  await holdCarry(page, 2);
  await expect(page.getByText(carrying, { exact: true })).toBeVisible();
  await expect(page.getByText(idle, { exact: true })).toHaveCount(0);
  if (isMobile) await expect(page.getByRole("button", { name: "Lari", exact: true })).toBeDisabled();
  await holdCarry(page, 0);
  await expect(page.getByText(idle, { exact: true })).toBeVisible();
  if (isMobile) await expect(page.getByRole("button", { name: "Lari", exact: true })).toBeEnabled();
});

test("penerima berpakaian ikut premis", async ({ page, isMobile }) => {
  test.skip(isMobile, "satu profil cukup");
  await newGame(page, false);
  for (const [zone, outfit] of [
    ["zone-delivery-1", "apron"],
    ["zone-delivery-4", "biasa"],
    ["zone-delivery-5", "kot-putih"],
    ["zone-delivery-7", "baju-kerja"],
  ] as const) {
    await page.evaluate((z) => {
      const mks = window.__mks as unknown as Api;
      mks.goTo(z);
      mks.previewHandover(z);
    }, zone);
    await expect
      .poll(() => page.evaluate((z) => (window.__mks as unknown as Api).receiverInfo(z)?.outfit ?? null, zone), {
        timeout: 15_000,
        message: zone,
      })
      .toBe(outfit);
  }
});
