/**
 * E2E Pelan 052 (pembetulan semakan akhir). Ditulis oleh perancang. Pelaksana TIDAK boleh menyunting fail ini.
 *
 * 1. Pratonton menunjukkan seluruh badan kurier, dari rambut atau topi hingga kasut.
 * 2. Telefon landskap 823×309: "Mula Misi" kelihatan penuh tanpa skrol.
 * 3. Online: model pemain lain dikekalkan apabila susunan jarak bertukar. Membina semula GLB semasa berjalan
 *    menyebabkan animasi bermula semula dan permainan tersentak.
 */
import { type Page, expect, test } from "@playwright/test";

// biome-ignore lint/suspicious/noExplicitAny: objek three.js daripada stor R3F
type Any = any;

test.beforeEach(async ({ page }) => {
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
});

/** Had menegak dan mendatar badan dalam pratonton; -1 hingga 1 ialah tepi kanvas. */
function frame(page: Page, glb: string) {
  return page.evaluate((name) => {
    for (const root of (window as unknown as { __kontrakRoots: Set<Any> }).__kontrakRoots) {
      const state = root.containerInfo?.getState?.();
      // Dunia dimuat di belakang menu sejak 0.14.0 dan juga memegang watak; ukur kanvas pratonton sahaja.
      if (!state?.gl?.domElement.closest('[role="img"]')) continue;
      // Pelan 054c E (pindaan perancang): GLB realistik tiada nod bernama seperti Mini; akar adegan
      // terus memegang `body-mesh`, jadi cari dalam seluruh adegan pratonton jika nama Mini tiada.
      const named = state?.scene?.getObjectByName(name);
      const mesh = (named ?? state?.scene)?.getObjectByName("body-mesh")?.parent;
      if (!mesh) continue;
      let [left, right, bottom, top] = [9, -9, 9, -9];
      state.scene.updateMatrixWorld(true);
      mesh.traverse((o: Any) => {
        if (!o.isMesh) return;
        const { position } = o.geometry.attributes;
        const index = o.geometry.index;
        const used = new Set<number>();
        for (let i = 0; i < (index?.count ?? position.count); i++) used.add(index ? index.getX(i) : i);
        for (const v of used) {
          const p = o.getVertexPosition(v, o.position.clone()).applyMatrix4(o.matrixWorld).project(state.camera);
          left = Math.min(left, p.x);
          right = Math.max(right, p.x);
          bottom = Math.min(bottom, p.y);
          top = Math.max(top, p.y);
        }
      });
      return { left, right, bottom, top };
    }
    return null;
  }, glb);
}

for (const [device, width, height] of [
  ["desktop", 1280, 720],
  ["potret", 412, 915],
  ["landskap", 823, 309],
] as const) {
  test(`pratonton ${device}: seluruh badan kurier dalam bingkai`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    await page.goto("/?touch=1");
    await page.getByRole("button", { name: /Permainan Baru/ }).click();
    if (device === "landskap")
      await expect(page.getByRole("button", { name: "Mula Misi" }), "tanpa skrol").toBeInViewport({ ratio: 1 });
    for (const [label, glb] of [
      ["Lelaki", "character-worker"],
      ["Perempuan", "character-female-a"],
    ]) {
      await page.getByRole("radiogroup", { name: "Watak" }).getByRole("radio", { name: label }).check({ force: true });
      await expect.poll(() => frame(page, glb), { timeout: 30_000 }).not.toBeNull();
      await page.waitForTimeout(1000);
      const box = await frame(page, glb);
      console.log(`[pratonton ${info.project.name} ${device} ${label}]`, JSON.stringify(box));
      expect(box?.top ?? 9, `${label}: kepala tidak terpotong`).toBeLessThanOrEqual(0.97);
      expect(box?.bottom ?? -9, `${label}: kasut tidak terpotong`).toBeGreaterThanOrEqual(-0.97);
      expect(box?.left ?? -9).toBeGreaterThanOrEqual(-0.97);
      expect(box?.right ?? 9).toBeLessThanOrEqual(0.97);
      expect((box?.top ?? 0) - (box?.bottom ?? 0), `${label}: cukup besar`).toBeGreaterThanOrEqual(1.1);
    }
  });
}

test("online: model pemain dikekalkan apabila susunan jarak bertukar", async ({ page }) => {
  await page.goto("/");
  await expect.poll(() => page.evaluate(() => "__mks" in window)).toBe(true);
  await page.evaluate(() => (window as unknown as { __mks: Any }).__mks.onlineDemo(3, "kaki"));
  const bodies = () =>
    page.evaluate(() => {
      const ids: Record<string, string> = {};
      for (const root of (window as unknown as { __kontrakRoots: Set<Any> }).__kontrakRoots) {
        const scene = root.containerInfo?.getState?.().scene;
        for (const i of [1, 2, 3]) {
          const group = scene?.getObjectByName(`pemain-demo-${i}`);
          const body = group?.visible && group.getObjectByName("body-mesh");
          if (body) ids[`demo-${i}`] = body.uuid;
        }
      }
      return ids;
    });
  await expect.poll(async () => Object.keys(await bodies()).length, { timeout: 40_000 }).toBe(3);
  // Tirai muat dibuka selepas bingkai pertama; sebelum itu tiada adegan untuk diukur.
  await expect
    .poll(() => page.evaluate(() => document.documentElement.dataset.dunia), { timeout: 40_000 })
    .toBe("siap");
  await page.waitForTimeout(2000);
  const before = await bodies();
  const nearest = () =>
    page.evaluate(() => (window as unknown as { __mks: Any }).__mks.onlineWorld().remotes.map((r: Any) => r.id));
  expect(Object.keys(before)).toHaveLength(3);
  // Demo 1 di z +9 dan Demo 2 di z +15: bergerak 14 m menukar siapa yang paling dekat. Ketiga-tiga kekal ≤ 40 m.
  await page.evaluate(async () => {
    const path = "/src/components/3d/player/world-state.ts";
    const { playerState } = await import(/* @vite-ignore */ path);
    playerState.getPosition().z += 14;
  });
  await page.waitForTimeout(3000);
  expect((await nearest()).sort()).toEqual(["demo-1", "demo-2", "demo-3"]);
  expect(await bodies(), "model yang sama, bukan salinan baharu").toEqual(before);
});
