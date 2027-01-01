/**
 * E2E Pelan 049a — kamera kenderaan tidak "zoom" masuk, pandangan telefon menegak cukup luas, pemain tidak
 * tertutup (NPC di titik mula, dinding gudang), tangan watak tidak terlalu panjang.
 * Ditulis oleh perancang. C9 TIDAK boleh menyunting fail ini.
 *
 * Punca (disahkan perancang pada master 9985c10, tangkapan sendiri 2026-12-13):
 * - `CameraFollow.tsx`: berjalan kaki → bangunan penghalang dilukis lutsinar; dalam kenderaan → `clampCamera`
 *   menarik kamera ke hadapan bangunan (contoh: kereta 2 m dari pintu zone-delivery-1, rumah di belakang →
 *   kamera ~3–4 m dari kereta, bukan 10 m).
 * - FOV menegak tetap 60°: telefon menegak (aspek ~0.45) hanya ~29° mendatar → lebar pandangan ~4–5 m.
 * - Permainan baharu: pemain bermula di lorong jalan; kereta NPC berhenti betul-betul di antara kamera dan pemain.
 * - Gudang dikecualikan daripada halangan kamera → berjalan dalam gudang, dinding gudang menutup pemain.
 * - Tangan kurier Mini (lengan GLB asal) turun di bawah paras pinggul — pemilik: "tangan terlampau panjang".
 *
 * API dev dituntut (`src/dev/test-api.ts` / `src/dev/render-info.tsx`, DEV sahaja):
 * - `cameraInfo()` menambah `fov` (FOV menegak semasa, darjah) dan `aspect` (kamera aktif);
 * - `cameraView(): { clear: boolean; blocker: string | null; distance: number } | null` — sinar dari kamera ke
 *   mata sasaran (watak berjalan: kedudukan + 1.0 m; dalam kenderaan: kenderaan + 1.0 m). `clear` = tiada mesh
 *   legap yang kelihatan memotong sinar (watak/kenderaan pemain sendiri dikecualikan; mesh lutsinar opacity
 *   < 0.5 dan objek tersembunyi dikecualikan; kereta NPC DIKIRA penghalang). `blocker` = nama objek/induk
 *   bernama terdekat yang menghalang. `distance` = jarak 3D kamera → mata sasaran (m);
 * - `rigProportions()` menambah `hand`: purata ketinggian tulang `tangan-1`/`tangan--1` dari tapak kaki (m);
 * - `handGap(): { left: number; right: number } | null` — jarak tulang `tangan-*` penunggang Mini ke sasaran
 *   genggaman hendal semasa menunggang (basikal/motor; `null` jika tidak menunggang).
 * `state()`, `goTo`, `goToMotor`, `prepareVehicleRoute`, `beliKenderaan`, `gunaKenderaan`, `npcTraffic`,
 * `finishMotorTransition`, `setMoney` sedia ada.
 */
import { type Page, expect, test } from "@playwright/test";

type View = { clear: boolean; blocker: string | null; distance: number } | null;
type Cam = { x: number; y: number; z: number; fov: number; aspect: number };
type Rig = { name: string; hip: number; top: number; riding: boolean; hand: number };
type Npc = { id: string; x: number; z: number };
type MksState = {
  onFoot: boolean;
  actionLabel: string;
  nearbyZoneId: string | null;
  motor: { x: number; z: number; heading: number };
  pos: { x: number; y: number; z: number };
  motorTransition: unknown;
};
type Api = {
  state(): MksState;
  cameraInfo(): Cam;
  cameraView(): View;
  rigProportions(): Rig[];
  handGap(): { left: number; right: number } | null;
  npcTraffic(): Npc[];
  goTo(zone: string): void;
  goToMotor(): void;
  prepareVehicleRoute(route: "jalan" | "pam" | "dinding" | "alamat"): void;
  beliKenderaan(id: string): void;
  gunaKenderaan(id: string): void;
  kurierLama(level: number): void;
  setMoney(amount: number): void;
  finishMotorTransition(): void;
};
const api = <T>(page: Page, fn: (a: Api) => T) =>
  page.evaluate(`(${fn.toString()})(window.__mks)`) as Promise<Awaited<T>>;
const state = (page: Page) => api(page, (a) => a.state());
const view = (page: Page) => api(page, (a) => a.cameraView());
const cam = (page: Page) => api(page, (a) => a.cameraInfo());

/** Lebar tanah yang kelihatan pada jarak sasaran: 2·d·tan(FOV mendatar / 2). */
const visibleWidth = (c: Cam, distance: number) => {
  const h = 2 * Math.atan(Math.tan((c.fov * Math.PI) / 360) * c.aspect);
  return 2 * distance * Math.tan(h / 2);
};

async function newGame(page: Page, touch: boolean) {
  await page.goto(touch ? "/?watak=mini&touch=1" : "/?watak=mini&touch=0");
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Kamera");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await expect
    .poll(() => page.evaluate(() => window.__mks?.renderInfo()?.calls ?? 0), { timeout: 60_000 })
    .toBeGreaterThan(0);
}

/** Pilih kenderaan di gudang, kemudian letak di laluan ujian dan naik (E / butang tindakan). */
async function ride(page: Page, vehicle: string, route: "jalan" | "alamat", touch = false) {
  await page.evaluate(() => {
    window.__mks?.kurierLama(20);
    window.__mks?.setMoney(999_999);
    window.__mks?.goTo("zone-pickup-1");
  });
  await expect.poll(async () => (await state(page)).nearbyZoneId, { timeout: 15_000 }).toBe("zone-pickup-1");
  await page.evaluate(
    ([v, r]) => {
      const mks = window.__mks as unknown as Api;
      if (v !== "basikal") mks.beliKenderaan(v);
      mks.gunaKenderaan(v);
      mks.prepareVehicleRoute(r as "jalan" | "alamat");
      mks.goToMotor();
    },
    [vehicle, route],
  );
  if (touch) {
    const label = (await state(page)).actionLabel;
    await page.getByRole("button", { name: label, exact: true }).tap();
  } else await page.keyboard.press("KeyE");
  await expect.poll(async () => (await state(page)).onFoot, { timeout: 30_000 }).toBe(false);
  await api(page, (a) => a.finishMotorTransition());
  // Kamera menyusul dengan redaman eksponen: beri masa untuk menetap.
  await page.waitForTimeout(2500);
}

test("permainan baharu: tiada NPC menutup pemain dan tiada kereta NPC dalam 6 m selama 3 s", async ({
  page,
  isMobile,
}) => {
  await newGame(page, isMobile);
  for (let i = 0; i < 4; i++) {
    const v = await view(page);
    expect(v, "cameraView tersedia").not.toBeNull();
    expect(v?.clear, `pemain tertutup oleh ${v?.blocker}`).toBe(true);
    const { pos } = await state(page);
    for (const npc of await api(page, (a) => a.npcTraffic())) {
      expect(Math.hypot(npc.x - pos.x, npc.z - pos.z), `${npc.id} terlalu dekat dengan pemain`).toBeGreaterThanOrEqual(
        6,
      );
    }
    await page.waitForTimeout(1000);
  }
});

/**
 * Ambang = 85% jarak bingkai (`CAR_CAMERA_DISTANCE` 10 m, `CAMERA_DISTANCE` 4.1 m): gagal jika rumah menolak
 * kamera ke hadapan. Dua roda diturunkan daripada 6.8 m apabila kamera motor didekatkan 8 → 4.1 m (0.39.0).
 */
for (const [vehicle, min] of [
  ["hatchback-13", 8.5],
  ["gen-2-matic", 3.5],
  ["basikal", 3.5],
] as const) {
  test(`${vehicle} berhenti dengan rumah di belakang: kamera kekal jauh (≥ ${min} m) dan pemain kelihatan`, async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "papan kekunci: desktop sahaja");
    await newGame(page, false);
    await ride(page, vehicle, "alamat");
    const s = await state(page);
    const c = await cam(page);
    const d = Math.hypot(c.x - s.motor.x, c.z - s.motor.z);
    expect(d, `jarak mendatar kamera–kenderaan ${d.toFixed(2)} m`).toBeGreaterThanOrEqual(min);
    const v = await view(page);
    expect(v?.clear, `pemain tertutup oleh ${v?.blocker}`).toBe(true);
  });
}

test("dalam gudang: dinding gudang tidak menutup pemain", async ({ page, isMobile }) => {
  test.skip(isMobile, "satu profil cukup");
  await newGame(page, false);
  await page.evaluate(() => window.__mks?.goTo("zone-pickup-1"));
  await expect.poll(async () => (await state(page)).nearbyZoneId, { timeout: 15_000 }).toBe("zone-pickup-1");
  await page.waitForTimeout(2000);
  const v = await view(page);
  expect(v?.clear, `pemain tertutup oleh ${v?.blocker}`).toBe(true);
});

test("telefon: lebar pandangan ≥ 9 m berjalan kaki dan atas skuter; FOV ≤ 80°, kamera ≤ 16 m", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "telefon: pixel-7 sahaja");
  await newGame(page, true);
  await page.waitForTimeout(2000);
  for (const phase of ["kaki", "skuter"] as const) {
    if (phase === "skuter") await ride(page, "gen-2-matic", "jalan", true);
    const c = await cam(page);
    const v = await view(page);
    expect(c.aspect, "telefon dimainkan melintang").toBeGreaterThan(1);
    expect(v).not.toBeNull();
    const distance = v?.distance ?? 0;
    expect(c.fov, `${phase}: FOV`).toBeLessThanOrEqual(80);
    expect(distance, `${phase}: jarak kamera`).toBeLessThanOrEqual(16);
    const width = visibleWidth(c, distance);
    expect(width, `${phase}: lebar pandangan ${width.toFixed(1)} m`).toBeGreaterThanOrEqual(9);
    expect(v?.clear, `${phase}: pemain tertutup oleh ${v?.blocker}`).toBe(true);
  }
});

test("desktop: FOV rehat kekal 60° (tiada perubahan pada skrin mendatar)", async ({ page, isMobile }) => {
  test.skip(isMobile, "desktop sahaja");
  await newGame(page, false);
  // Kamera turun dari pemandangan menu selama 2.4 s sebelum FOV berehat.
  await expect.poll(async () => Math.abs((await cam(page)).fov - 60), { timeout: 15_000 }).toBeLessThanOrEqual(0.5);
  const c = await cam(page);
  expect(c.aspect).toBeGreaterThan(1);
  expect(Math.abs(c.fov - 60), `FOV ${c.fov}`).toBeLessThanOrEqual(0.5);
});

test("tangan kurier: tidak di bawah paras pinggul semasa berdiri; genggaman hendal tepat semasa menunggang", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "papan kekunci: desktop sahaja");
  await newGame(page, false);
  await page.waitForTimeout(1500);
  const standing = (await api(page, (a) => a.rigProportions())).find((r) => r.name === "courier" && !r.riding);
  expect(standing, "kurier berdiri").toBeDefined();
  if (standing) {
    expect(
      standing.hand,
      `tangan ${standing.hand.toFixed(3)} m, pinggul ${standing.hip.toFixed(3)} m`,
    ).toBeGreaterThanOrEqual(standing.hip);
    expect(standing.hand).toBeLessThan(standing.top);
  }
  for (const vehicle of ["basikal", "gen-2-matic"]) {
    await ride(page, vehicle, "jalan");
    const gap = await api(page, (a) => a.handGap());
    expect(gap, `${vehicle}: handGap`).not.toBeNull();
    expect(Math.max(gap?.left ?? 1, gap?.right ?? 1), `${vehicle}: tangan ke hendal`).toBeLessThanOrEqual(0.05);
    await page.keyboard.press("KeyE");
    await expect.poll(async () => (await state(page)).onFoot, { timeout: 30_000 }).toBe(true);
  }
});
