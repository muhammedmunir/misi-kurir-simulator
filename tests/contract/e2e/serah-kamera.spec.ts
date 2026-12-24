/**
 * E2E kontrak Pelan 050 — kamera serah terima: penerima kelihatan, tidak di bawah panel, tiada objek
 * dekat kamera menutup syot.
 * Ditulis oleh perancang. C9 TIDAK boleh menyunting fail ini.
 *
 * Konfigurasi Playwright utama: desktop-chrome (1280×720), pixel-7 landskap (863×360) dan pixel-7 landskap
 * (konteks sentuh 823×309 dicipta sendiri). Kesemua 9 alamat melalui `__mks.previewHandover(zone)`.
 *
 * Punca (diukur perancang pada master 4755441, 2026-12-14, selepas kamera dan penerima pegun):
 * - desktop zon 5: 40% kotak skrin penerima di bawah panel;
 * - Pixel 7 potret zon 1 (serah terima pertama selepas permainan baharu): penerima di luar skrin, dan syot
 *   hanya menunjukkan jalan kosong;
 * - landskap 823×309: 100% penerima di bawah panel di kesemua 9 alamat.
 *
 * Ukuran tanpa API C9: cangkuk `__REACT_DEVTOOLS_GLOBAL_HOOK__` palsu dipasang sebelum muat; akar fiber R3F
 * (`containerInfo.getState()`) memberi `scene`, `camera`, `raycaster`, `size`.
 * - Kotak skrin penerima: unjuran 8 bucu kotak sempadan geometri setiap mesh dalam kumpulan
 *   `penerima-<zoneId>` (049b) ke piksel kanvas.
 * - Tindihan = luas (kotak penerima ∩ kotak `dialog` "Panel Serah Terima") ÷ luas kotak penerima yang dalam
 *   viewport.
 * - Liputan dekat = pecahan sinar grid 16×9 dari kamera (`raycaster.near` = `camera.near`, `far` = 3 m) yang
 *   mengenai mesh kelihatan berbahan legap (bukan `transparent` dengan `opacity` < 0.5), BUKAN milik
 *   kumpulan `player`/`motor`/`bicycle`, dan > 1.5 m mendatar dari `state().visualPos`.
 * Ukuran diambil selepas kamera pegun (anjakan < 0.02 m dalam 400 ms) dan kotak skrin penerima pegun (< 1 px).
 *
 * Dituntut di setiap alamat dan setiap paparan:
 * - ≥ 60% kotak skrin penerima berada dalam viewport;
 * - tindihan penerima dengan panel ≤ 0.15;
 * - liputan dekat ≤ 0.05.
 */
import { type Page, expect, test } from "@playwright/test";

type Api = {
  goTo(z: string): void;
  setNextCustomer(m: string): void;
  previewHandover(z: string): void;
  state(): { nearbyZoneId: string | null; visualPos: { x: number; y: number; z: number } };
};
type Box = { x: number; y: number; width: number; height: number };
type Shot = { recv: Box | null; coverage: number };

function installHook() {
  const roots = new Set<{ containerInfo?: { getState?: () => unknown } }>();
  const w = window as unknown as Record<string, unknown>;
  w.__kontrakRoots = roots;
  w.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
    supportsFiber: true,
    renderers: new Map(),
    inject: () => 1,
    onCommitFiberRoot: (_id: number, root: { containerInfo?: { getState?: () => unknown } }) => roots.add(root),
    onCommitFiberUnmount: () => {},
    onPostCommitFiberRoot: () => {},
    checkDCE: () => {},
  };
}

/** Dijalankan dalam halaman. Kod tulen JS (tiada import) kerana diserialkan oleh page.evaluate. */
function measure(zone: string): Shot | { cam: [number, number, number] } {
  // biome-ignore lint/suspicious/noExplicitAny: objek three.js daripada stor R3F
  type Any = any;
  const w = window as unknown as Record<string, Any>;
  let store: Any;
  for (const r of w.__kontrakRoots as Set<Any>) {
    const s = r.containerInfo?.getState?.();
    if (s?.raycaster && s.scene?.getObjectByName("motor")) store = s;
  }
  const { scene, camera, raycaster, size } = store;
  if (zone === "") return { cam: [camera.position.x, camera.position.y, camera.position.z] };
  const V = camera.position.constructor;
  let recv: Box | null = null;
  const group = scene.getObjectByName(`penerima-${zone}`);
  if (group) {
    let minX = Number.POSITIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    group.updateMatrixWorld(true);
    group.traverse((o: Any) => {
      if (!o.isMesh || !o.geometry) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      const b = o.geometry.boundingBox;
      for (const x of [b.min.x, b.max.x])
        for (const y of [b.min.y, b.max.y])
          for (const z of [b.min.z, b.max.z]) {
            const p = new V(x, y, z).applyMatrix4(o.matrixWorld).project(camera);
            const sx = ((p.x + 1) / 2) * size.width;
            const sy = ((1 - p.y) / 2) * size.height;
            minX = Math.min(minX, sx);
            maxX = Math.max(maxX, sx);
            minY = Math.min(minY, sy);
            maxY = Math.max(maxY, sy);
          }
    });
    if (Number.isFinite(minX)) recv = { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
  }
  const me = (w.__mks as Api).state().visualPos;
  const visible = (o: Any) => {
    for (let n = o; n; n = n.parent) if (!n.visible) return false;
    return true;
  };
  const mine = (o: Any) => {
    for (let n = o; n; n = n.parent) if (n.name === "player" || n.name === "motor" || n.name === "bicycle") return true;
    return false;
  };
  const opaque = (m: Any) =>
    (Array.isArray(m) ? m : [m]).some((x: Any) => x && !(x.transparent && x.opacity < 0.5) && x.visible !== false);
  const [near, far] = [raycaster.near, raycaster.far];
  raycaster.near = camera.near;
  raycaster.far = 3;
  let hit = 0;
  for (let i = 0; i < 16; i++)
    for (let j = 0; j < 9; j++) {
      raycaster.setFromCamera({ x: ((i + 0.5) / 16) * 2 - 1, y: ((j + 0.5) / 9) * 2 - 1 }, camera);
      const h = raycaster
        .intersectObjects(scene.children, true)
        .find(
          (x: Any) =>
            x.object.isMesh &&
            visible(x.object) &&
            opaque(x.object.material) &&
            !mine(x.object) &&
            Math.hypot(x.point.x - me.x, x.point.z - me.z) > 1.5,
        );
      if (h) hit++;
    }
  raycaster.near = near;
  raycaster.far = far;
  return { recv, coverage: hit / 144 };
}

async function settle(page: Page, zone: string) {
  const sample = async () => {
    const cam = (await page.evaluate(measure, "")) as { cam: number[] };
    const shot = (await page.evaluate(measure, zone)) as Shot;
    const r = shot.recv;
    return [...cam.cam, r?.x ?? Number.NaN, r?.y ?? Number.NaN, r?.width ?? Number.NaN];
  };
  let last = await sample();
  for (let i = 0; i < 60; i++) {
    await page.waitForTimeout(400);
    // Pindaan perancang 2026-12-15: tanpa bingkai baharu, kamera yang tersekat kelihatan "pegun" (mesin sibuk).
    await page.evaluate(async () => {
      for (let f = 0; f < 3; f++) await new Promise((done) => requestAnimationFrame(done));
    });
    const now = await sample();
    const cam = Math.hypot(now[0] - last[0], now[1] - last[1], now[2] - last[2]);
    const recv = Math.max(Math.abs(now[3] - last[3]), Math.abs(now[4] - last[4]), Math.abs(now[5] - last[5]));
    if (cam < 0.02 && recv < 1) return;
    last = now;
  }
  throw new Error(`kamera atau penerima serah terima ${zone} tidak pegun dalam 24 s`);
}

async function checkAll(page: Page, label: string) {
  await page.addInitScript(installHook);
  await page.goto(page.viewportSize()?.width === 823 || label !== "desktop" ? "/?touch=1" : "/");
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Kamera Serah");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await expect(page.locator("canvas[data-engine]")).toBeVisible();
  await expect.poll(() => page.evaluate(() => "__mks" in window), { timeout: 30_000 }).toBe(true);
  const vp = page.viewportSize() ?? { width: 0, height: 0 };
  const report: Record<string, { inView: number; overlap: number; coverage: number }> = {};
  for (let i = 1; i <= 9; i++) {
    const zone = `zone-delivery-${i}`;
    await page.evaluate((z) => {
      const m = (window as unknown as { __mks: Api }).__mks;
      m.goTo(z);
      m.setNextCustomer("home");
      m.previewHandover(z);
    }, zone);
    const panel = page.getByRole("dialog", { name: "Panel Serah Terima" });
    await expect(panel).toBeVisible();
    await settle(page, zone);
    const shot = (await page.evaluate(measure, zone)) as Shot;
    const p = await panel.boundingBox();
    expect(shot.recv, `${label} ${zone}: kumpulan penerima-${zone}`).not.toBeNull();
    if (shot.recv && p) {
      const r = shot.recv;
      const area = r.width * r.height;
      const clip = (a0: number, a1: number, b0: number, b1: number) => Math.max(0, Math.min(a1, b1) - Math.max(a0, b0));
      const inViewArea = clip(r.x, r.x + r.width, 0, vp.width) * clip(r.y, r.y + r.height, 0, vp.height);
      const overPanel =
        clip(Math.max(r.x, 0), Math.min(r.x + r.width, vp.width), p.x, p.x + p.width) *
        clip(Math.max(r.y, 0), Math.min(r.y + r.height, vp.height), p.y, p.y + p.height);
      report[zone] = {
        inView: area > 0 ? inViewArea / area : 0,
        overlap: inViewArea > 0 ? overPanel / inViewArea : 1,
        coverage: shot.coverage,
      };
    }
    await page.getByRole("button", { name: "Batal", exact: true }).click();
    await expect(panel).toHaveCount(0);
  }
  console.log(`[serah-kamera ${label}]`, JSON.stringify(report));
  for (const [zone, m] of Object.entries(report)) {
    expect(m.inView, `${label} ${zone}: penerima dalam viewport`).toBeGreaterThanOrEqual(0.6);
    expect(m.overlap, `${label} ${zone}: penerima di bawah panel`).toBeLessThanOrEqual(0.15);
    expect(m.coverage, `${label} ${zone}: objek dekat kamera menutup syot`).toBeLessThanOrEqual(0.05);
  }
}

test("serah terima: penerima kelihatan di sisi panel, syot tidak tertutup (9 alamat)", async ({ page }, info) => {
  test.setTimeout(300_000);
  await checkAll(page, info.project.name === "pixel-7" ? "landskap Pixel 7" : "desktop");
});

test("serah terima landskap 823×309: penerima kelihatan di sisi panel (9 alamat)", async ({ browser }, info) => {
  test.skip(info.project.name !== "pixel-7", "landskap telefon: projek pixel-7 sahaja");
  test.setTimeout(300_000);
  const context = await browser.newContext({ viewport: { width: 823, height: 309 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await checkAll(page, "landskap");
  await context.close();
});
