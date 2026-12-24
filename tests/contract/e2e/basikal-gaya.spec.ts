/**
 * E2E kontrak Pelan 051 — basikal kurier dalam babak sebenar (desktop-chrome; ukuran sama di semua profil).
 * Ditulis oleh perancang. C9 TIDAK boleh menyunting fail ini.
 *
 * Ukuran tanpa API C9: cangkuk `__REACT_DEVTOOLS_GLOBAL_HOOK__` palsu → `containerInfo.getState().scene`.
 * Ruang ukuran: ruang setempat kumpulan `motor` (x = sisi, y = atas, z = hadapan).
 *
 * Dituntut semasa menunggang dan mengayuh (≥ 2 m/s):
 * - Kotak penghantaran kurier `bicycle-crate` (anak kumpulan `bicycle`) kelihatan, di belakang pelana
 *   (pusat z < pelana), lebar ≥ 0.22 m dan tinggi ≥ 0.15 m — identiti kurier yang kelihatan dari kamera
 *   susulan di belakang. Kini: tiada (hanya rak rata 1.8 cm).
 * - Kumpulan `bicycle` melukis ≤ 7 objek mesh kelihatan (kini 4: rangka, roda bertika, fork, pedal).
 * - Kasut tidak menembusi rangka: setiap sampel, |x| tulang kasut (`kasut-1`, `kasut--1`) ≥ 0.10 m.
 * - Kaki masih di pedal (≤ 0.06 m, `pedalGap()` 041d) dan lutut naik turun ≥ 0.06 m sepanjang kayuhan.
 */
import { expect, test } from "@playwright/test";

type Sample = {
  crate: { cx: number; cz: number; w: number; h: number; visible: boolean } | null;
  seatZ: number;
  meshes: number;
  shoeX: number[];
  kneeY: number[];
  gap: number[];
};

test.beforeEach(async ({ page }, info) => {
  test.skip(info.project.name !== "desktop-chrome", "papan kekunci: desktop sahaja");
  await page.addInitScript(() => {
    const roots = new Set<unknown>();
    const w = window as unknown as Record<string, unknown>;
    w.__kontrakRoots = roots;
    w.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
      supportsFiber: true,
      renderers: new Map(),
      inject: () => 1,
      onCommitFiberRoot: (_id: number, root: unknown) => roots.add(root),
      onCommitFiberUnmount: () => {},
      onPostCommitFiberRoot: () => {},
      checkDCE: () => {},
    };
  });
  await page.goto("/?watak=mini&touch=0");
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Basikal Gaya");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await expect
    .poll(() => page.evaluate(() => window.__mks?.renderInfo()?.calls ?? 0), { timeout: 60_000 })
    .toBeGreaterThan(0);
});

test("basikal kurier: kotak penghantaran, bajet mesh, kasut di luar rangka, kayuhan kelihatan", async ({ page }) => {
  test.setTimeout(180_000);
  await page.evaluate(() => {
    window.__mks?.prepareVehicleRoute("jalan");
    window.__mks?.goToMotor();
  });
  await page.keyboard.press("KeyE");
  await expect
    .poll(async () => (await page.evaluate(() => window.__mks?.state()))?.onFoot, { timeout: 30_000 })
    .toBe(false);
  await page.evaluate(() => {
    window.__mks?.finishMotorTransition();
    window.__mks?.clearLane();
  });
  await page.keyboard.down("KeyW");
  let s: Sample;
  try {
    await expect
      .poll(async () => (await page.evaluate(() => window.__mks?.state()))?.motorSpeed ?? 0, { timeout: 30_000 })
      .toBeGreaterThan(2);
    s = await page.evaluate(async () => {
      // biome-ignore lint/suspicious/noExplicitAny: objek three.js daripada stor R3F
      type Any = any;
      const w = window as unknown as Record<string, Any>;
      let store: Any;
      for (const r of w.__kontrakRoots as Set<Any>) {
        const st = r.containerInfo?.getState?.();
        if (st?.scene?.getObjectByName("motor")) store = st;
      }
      const motor = store.scene.getObjectByName("motor");
      const bicycle = motor.getObjectByName("bicycle");
      const rider = motor.getObjectByName("rider");
      const V = store.camera.position.constructor;
      const local = (o: Any) => motor.worldToLocal(o.getWorldPosition(new V()));
      const visible = (o: Any) => {
        for (let n = o; n; n = n.parent) if (!n.visible) return false;
        return true;
      };
      let meshes = 0;
      bicycle.traverse((o: Any) => {
        if (o.isMesh && visible(o)) meshes++;
      });
      let crate: Sample["crate"] = null;
      const c = bicycle.getObjectByName("bicycle-crate");
      if (c) {
        const lo = new V(Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY);
        const hi = new V(Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY);
        c.updateMatrixWorld(true);
        c.traverse((o: Any) => {
          if (!o.isMesh || !o.geometry) return;
          if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
          const b = o.geometry.boundingBox;
          for (const x of [b.min.x, b.max.x])
            for (const y of [b.min.y, b.max.y])
              for (const z of [b.min.z, b.max.z]) {
                const p = motor.worldToLocal(new V(x, y, z).applyMatrix4(o.matrixWorld));
                lo.min(p);
                hi.max(p);
              }
        });
        crate = Number.isFinite(lo.x)
          ? { cx: (lo.x + hi.x) / 2, cz: (lo.z + hi.z) / 2, w: hi.x - lo.x, h: hi.y - lo.y, visible: visible(c) }
          : null;
      }
      const seat = rider.getObjectByName("kasut-1").parent.parent;
      const seatZ = local(seat).z;
      const shoeX: number[] = [];
      const kneeY: number[] = [];
      const gap: number[] = [];
      for (let i = 0; i < 45; i++) {
        await new Promise((r) => requestAnimationFrame(r));
        const l = rider.getObjectByName("kasut-1");
        const r = rider.getObjectByName("kasut--1");
        shoeX.push(Math.abs(local(l).x), Math.abs(local(r).x));
        kneeY.push(local(l.parent).y);
        const g = w.__mks.pedalGap();
        if (g) gap.push(g.left, g.right);
      }
      return { crate, seatZ, meshes, shoeX, kneeY, gap };
    });
  } finally {
    await page.keyboard.up("KeyW");
  }
  console.log(
    "[basikal-gaya]",
    JSON.stringify({
      crate: s.crate,
      seatZ: s.seatZ,
      meshes: s.meshes,
      shoeXmin: Math.min(...s.shoeX),
      knee: Math.max(...s.kneeY) - Math.min(...s.kneeY),
      gapMax: Math.max(...s.gap),
    }),
  );
  expect(s.crate, "objek bicycle-crate").not.toBeNull();
  if (s.crate) {
    expect(s.crate.visible, "kotak penghantaran kelihatan").toBe(true);
    expect(s.crate.cz, "kotak di belakang pelana").toBeLessThan(s.seatZ);
    expect(s.crate.w, "lebar kotak").toBeGreaterThanOrEqual(0.22);
    expect(s.crate.h, "tinggi kotak").toBeGreaterThanOrEqual(0.15);
  }
  expect(s.meshes, "mesh kelihatan dalam kumpulan bicycle").toBeLessThanOrEqual(7);
  expect(Math.min(...s.shoeX), "kasut menembusi rangka").toBeGreaterThanOrEqual(0.1);
  expect(s.gap.length, "pedalGap disampel").toBeGreaterThan(0);
  expect(Math.max(...s.gap), "kaki tertanggal dari pedal").toBeLessThanOrEqual(0.06);
  expect(Math.max(...s.kneeY) - Math.min(...s.kneeY), "lutut naik turun").toBeGreaterThanOrEqual(0.06);
});
