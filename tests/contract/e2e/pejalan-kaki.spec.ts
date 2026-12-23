/**
 * E2E Pelan 054a — pejalan kaki dalam dunia. Ditulis oleh perancang. Pelaksana TIDAK boleh menyunting fail ini.
 *
 * API dev: `__mks.pedestrians(): Pedestrian[]` — senarai hidup yang dipaparkan.
 * Babak: kumpulan bernama `pejalan-kaki` mengandungi semua paparan (≤ 3 objek dilukis, tiada SkinnedMesh).
 */
import { type Page, expect, test } from "@playwright/test";

// biome-ignore lint/suspicious/noExplicitAny: objek dev dan three.js
type Any = any;
type Walker = { id: string; x: number; z: number; fade: number; look: number; state: string };

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const roots = new Set<unknown>();
    (window as Any).__kontrakRoots = roots;
    (window as Any).__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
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

const walkers = (page: Page): Promise<Walker[]> => page.evaluate(() => (window as Any).__mks.pedestrians());
const calls = (page: Page) =>
  page.evaluate(() => (window as Any).__mks.renderInfo() as { calls: number; triangles: number });
const setClock = (page: Page, minutes: number) =>
  page.evaluate(async (worldMinutes) => {
    const path = "/src/store/gamestate.ts";
    (await import(/* @vite-ignore */ path)).useGameStateStore.setState({ worldMinutes });
  }, minutes);

async function start(page: Page, isMobile: boolean) {
  await page.goto(`/?touch=${isMobile ? 1 : 0}`);
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Kurir Ujian");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await expect(page.locator("canvas[data-engine]")).toBeVisible({ timeout: 30_000 });
  await expect.poll(async () => (await calls(page))?.calls ?? 0, { timeout: 60_000 }).toBeGreaterThan(0);
  await expect
    .poll(async () => (await walkers(page)).filter((p) => p.fade > 0).length, { timeout: 30_000 })
    .toBeGreaterThanOrEqual(20);
}

/** Objek sebenar di bawah kumpulan: kedudukan setiap orang diambil daripada matriks instans. */
const drawn = (page: Page) =>
  page.evaluate(() => {
    for (const root of (window as Any).__kontrakRoots) {
      const group = root.containerInfo?.getState?.().scene?.getObjectByName("pejalan-kaki");
      if (!group) continue;
      const out = { objects: 0, skinned: 0, shadows: 0, people: [] as { x: number; z: number; height: number }[] };
      group.traverse((o: Any) => {
        if (!o.isMesh) return;
        out.objects++;
        if (o.isSkinnedMesh) out.skinned++;
        if (o.castShadow) out.shadows++;
        if (!o.isInstancedMesh) return;
        for (let i = 0; i < o.count; i++) {
          const m = o.instanceMatrix.array.slice(i * 16, i * 16 + 16);
          out.people.push({ x: m[12], z: m[14], height: Math.hypot(m[4], m[5], m[6]) });
        }
      });
      return out;
    }
    return null;
  });

test("pejalan kaki kelihatan, bergerak, dan kekal dalam bajet", async ({ page, isMobile }, info) => {
  const budget = isMobile ? 80 : 110;
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && /shader|webgl/i.test(m.text()) && errors.push(m.text()));
  await start(page, isMobile);
  const before = await walkers(page);
  expect(new Set(before.map((p) => p.look)).size).toBeGreaterThanOrEqual(5);
  const scene = await drawn(page);
  expect(scene?.objects ?? 99).toBeLessThanOrEqual(3);
  expect(scene?.skinned).toBe(0);
  expect(scene?.shadows, "tiada laluan bayang tambahan").toBe(0);
  const live = await walkers(page);
  const matched = live.filter((p) => scene?.people.some((q) => Math.hypot(p.x - q.x, p.z - q.z) < 1.5));
  expect(matched.length, "senarai logik dipaparkan").toBeGreaterThanOrEqual(18);
  // Pelukis perisian hanya mencapai ~3 bingkai/s dan setiap bingkai dihadkan 0.1 s, jadi tunggu jarak, bukan jam.
  await expect
    .poll(
      async () => {
        const after = new Map((await walkers(page)).map((p) => [p.id, p]));
        return before.filter(
          (p) => Math.hypot(p.x - (after.get(p.id)?.x ?? p.x), p.z - (after.get(p.id)?.z ?? p.z)) > 0.5,
        ).length;
      },
      { message: "mereka berjalan", timeout: 20_000 },
    )
    .toBeGreaterThanOrEqual(10);
  const render = await calls(page);
  console.log(`[pejalan-kaki ${info.project.name}]`, JSON.stringify({ ...render, objects: scene?.objects }));
  expect(render.calls).toBeLessThanOrEqual(budget);
  await page.screenshot({ path: info.outputPath("pejalan-kaki.png") });
  expect(errors).toEqual([]);
});

test("malam sunyi, dan online kekal dalam bajet", async ({ page, isMobile }, info) => {
  await start(page, isMobile);
  await setClock(page, 23 * 60);
  await expect
    .poll(async () => (await walkers(page)).filter((p) => p.fade > 0).length, { timeout: 20_000 })
    .toBeLessThanOrEqual(8);
  await page.reload();
  await expect.poll(() => page.evaluate(() => "__mks" in window)).toBe(true);
  await page.evaluate(() => (window as Any).__mks.onlineDemo(7, "kaki"));
  await expect.poll(async () => (await walkers(page)).length, { timeout: 40_000 }).toBeGreaterThan(0);
  await page.waitForTimeout(4000);
  const render = await calls(page);
  console.log(`[pejalan-kaki online ${info.project.name}]`, JSON.stringify(render));
  expect(render.calls).toBeLessThanOrEqual(isMobile ? 80 : 110);
});

test("serah terima: tiada pejalan kaki di antara kamera dan penerima", async ({ page, isMobile }, info) => {
  await start(page, isMobile);
  await page.evaluate(() => {
    const mks = (window as Any).__mks;
    mks.setNextCustomer("home");
    mks.prepareCarry(1);
  });
  const zone = await page.evaluate(async () => {
    const path = "/src/lib/delivery-system.ts";
    const { zoneById } = await import(/* @vite-ignore */ path);
    const target = (window as Any).__mks.state().carry.length && (window as Any).__mks.state().cargo[0].target;
    (window as Any).__mks.goTo(target);
    return zoneById(target).position as { x: number; z: number };
  });
  await expect
    .poll(() => page.evaluate(() => (window as Any).__mks.state().actionLabel), { timeout: 15_000 })
    .toMatch(/SERAH/i);
  if (isMobile) await page.getByRole("button", { name: /SERAH/i }).first().tap();
  else await page.keyboard.press("KeyE");
  await expect(page.getByRole("dialog", { name: "Panel Serah Terima" })).toBeVisible({ timeout: 15_000 });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: info.outputPath("serah.png") });
  for (let i = 0; i < 6; i++) {
    const near = (await walkers(page)).filter((p) => p.fade > 0 && Math.hypot(p.x - zone.x, p.z - zone.z) < 6);
    expect(near).toEqual([]);
    await page.waitForTimeout(500);
  }
});

/** Pemain dan penerima mesti terpisah dari sudut kamera; garis pusat ke pusat ~1.5 m. */
test("serah terima: kurier tidak menutup penerima, dan penerima tiada tongkat lengan", async ({ page, isMobile }) => {
  await start(page, isMobile);
  for (const zone of ["zone-delivery-1", "zone-delivery-4", "zone-delivery-5", "zone-delivery-9"]) {
    await page.evaluate((id) => {
      const mks = (window as Any).__mks;
      mks.goTo(id);
      mks.previewHandover(id);
    }, zone);
    await page.waitForTimeout(2500);
    const shot = await page.evaluate(async (id) => {
      const path = "/src/components/3d/PlayerController.tsx";
      const { playerState } = await import(/* @vite-ignore */ path);
      const player = playerState.getPosition();
      const cam = (window as Any).__mks.cameraInfo();
      for (const root of (window as Any).__kontrakRoots) {
        const group = root.containerInfo?.getState?.().scene?.getObjectByName(`penerima-${id}`);
        if (!group) continue;
        let triangles = 0;
        group.traverse((o: Any) => {
          if (o.isSkinnedMesh && o.name === "body-mesh") triangles = o.geometry.index.count / 3;
        });
        const r = group.position;
        const view = Math.hypot(r.x - cam.x, r.z - cam.z);
        const side = Math.abs((r.x - cam.x) * (player.z - cam.z) - (r.z - cam.z) * (player.x - cam.x)) / view;
        return {
          side,
          triangles,
          gap: Math.hypot(r.x - player.x, r.z - player.z),
          female: id !== "zone-delivery-5" && id !== "zone-delivery-9",
        };
      }
      return null;
    }, zone);
    expect(shot, zone).not.toBeNull();
    expect(shot?.gap, `${zone}: jarak kurier ke penerima`).toBeGreaterThan(1);
    expect(shot?.side, `${zone}: jarak sisi dari sudut kamera (m)`).toBeGreaterThanOrEqual(0.7);
    // Pelan 054c E (pindaan perancang): lalai kini realistik, tiada tongkat lengan dalam model jana skrip.
    // Had 626 segi tiga khusus character-female-a Mini; kini had bajet 054c (≤ 8000 segi tiga).
    if (shot?.female) expect(shot.triangles, `${zone}: bajet penerima realistik`).toBeLessThanOrEqual(8000);
    expect(shot?.triangles).toBeGreaterThan(300);
  }
});
