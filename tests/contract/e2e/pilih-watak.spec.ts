/**
 * E2E Pelan 052 — pilih watak kurier dan warna seragam. Ditulis oleh perancang. C9 TIDAK boleh menyunting fail ini.
 *
 * UI yang dituntut (Permainan Baru sahaja; pemilik 2026-12-22: watak kekal selepas permainan bermula):
 * - `radiogroup` "Watak": `radio` "Lelaki" (lalai) dan "Perempuan";
 * - `radiogroup` "Warna seragam": `radio` "Biru" (lalai), "Hijau", "Merah";
 * - Permainan Baru: `img` bernama "Pratonton watak: perempuan, seragam merah" (ikut pilihan). Kanvas pratonton
 *   tidak boleh membawa atribut `data-engine`: ujian lain mengenali dunia permainan melalui atribut itu.
 * - Tetapan tidak menawarkan watak, warna seragam atau cuaca.
 *
 * API dev: `onlineDemo(others, vk?)` — `vk` memaksa jenis semua pemain palsu; watak bergilir supaya Demo 1–3 berbeza.
 * `onlineWorld().remotes[].look` = kod watak. Dalam babak, pemain penuh yang berjalan kaki ialah kumpulan
 * bernama `pemain-<id>` yang mengandungi model kurier Mini beranimasi.
 */
import { type Locator, type Page, expect, test } from "@playwright/test";

type Remote = { id: string; name: string; vk: string; lod: string; look?: string };
type Api = {
  onlineDemo(others: number, vk?: string): void;
  onlineWorld(): { remotes: Remote[] };
  renderInfo(): { calls: number; triangles: number } | null;
  pedalGap(): { left: number; right: number } | null;
  miniParcelGrip(): { maxGap: number } | null;
  prepareCarry(count: number): void;
  prepareVehicleRoute(route: "jalan"): void;
  goToMotor(): void;
  clearLane(): void;
  finishMotorTransition(): void;
  state(): { onFoot: boolean; motorSpeed: number };
};

function installHook() {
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
}

type Model = { glb: string; shirt: string; armReach: number; solePitch: number; riding: boolean };

/** Baca model kurier sebenar dalam babak di bawah kumpulan `group` (dijalankan dalam halaman). */
function readModels(group: string): Model[] {
  // biome-ignore lint/suspicious/noExplicitAny: objek three.js daripada stor R3F
  type Any = any;
  let scene: Any;
  for (const r of (window as unknown as Record<string, Any>).__kontrakRoots as Set<Any>) {
    const s = r.containerInfo?.getState?.();
    if (s?.scene?.getObjectByName(group)) scene = s.scene;
  }
  const out: Model[] = [];
  scene?.getObjectByName(group)?.traverse((o: Any) => {
    if (o.name !== "character-worker" && o.name !== "character-female-a") return;
    const mesh = o.getObjectByName("body-mesh");
    const { position, uv, skinIndex, skinWeight } = mesh.geometry.attributes;
    const index = mesh.geometry.index;
    const used = new Set<number>();
    for (let i = 0; i < (index?.count ?? position.count); i++) used.add(index ? index.getX(i) : i);
    const cells = new Map<string, number>();
    const V = mesh.position.constructor;
    const toe: Any[] = [];
    const heel: Any[] = [];
    let armReach = 0;
    mesh.updateWorldMatrix(true, true);
    for (const v of used) {
      let slot = 0;
      for (let j = 1; j < 4; j++) if (skinWeight.getComponent(v, j) > skinWeight.getComponent(v, slot)) slot = j;
      const bone: string = mesh.skeleton.bones[skinIndex.getComponent(v, slot)].name;
      const cell = `${Math.floor(uv.getX(v) * 16)}:${Math.floor(uv.getY(v) * 4)}`;
      if (bone === "torso" && cell !== "1:2") cells.set(cell, (cells.get(cell) ?? 0) + 1);
      if (/^(arm|siku|tangan)/.test(bone)) armReach = Math.max(armReach, Math.abs(position.getX(v)));
      // Tapak kasut putih (petak 15:3), sebelah kiri sahaja: hujung kaki ialah +z dalam pose rehat.
      if (cell === "15:3" && position.getX(v) > 0 && Math.abs(position.getZ(v)) > 0.05)
        (position.getZ(v) > 0 ? toe : heel).push(mesh.getVertexPosition(v, new V()).applyMatrix4(mesh.matrixWorld));
    }
    const mean = (list: Any[]) => list.reduce((sum, p) => sum.add(p), new V()).divideScalar(Math.max(1, list.length));
    const [a, b] = [mean(toe), mean(heel)];
    let riding = false;
    for (let n = o; n; n = n.parent) if (n.name === "rider") riding = true;
    out.push({
      glb: o.name,
      shirt: [...cells].sort((p, q) => q[1] - p[1])[0]?.[0] ?? "",
      armReach,
      solePitch: (Math.atan2(a.y - b.y, Math.hypot(a.x - b.x, a.z - b.z)) * 180) / Math.PI,
      riding,
    });
  });
  return out;
}

const SHIRT = { biru: "1:1", hijau: "9:2", merah: "15:2" };
const api = <T>(page: Page, fn: (a: Api) => T) =>
  page.evaluate(
    ([src]) => new Function("a", `return (${src})(a)`)((window as unknown as { __mks: unknown }).__mks) as T,
    [fn.toString()],
  );
const walking = async (page: Page) => (await page.evaluate(readModels, "player")).find((m) => !m.riding);
const radio = (page: Page, group: string, name: string) =>
  page.getByRole("radiogroup", { name: group }).getByRole("radio", { name, exact: true });

async function pick(page: Page, group: string, name: string) {
  await radio(page, group, name).check({ force: true });
  await expect(radio(page, group, name)).toBeChecked();
}

/** Kawasan sentuh pilihan = kotak radio atau labelnya, mana yang lebih besar. */
async function touchSize(target: Locator) {
  return target.evaluate((el) => {
    const box = (el.closest("label") ?? el).getBoundingClientRect();
    return Math.min(box.width, box.height);
  });
}

async function inWorld(page: Page) {
  await expect(page.locator("canvas[data-engine]")).toBeVisible({ timeout: 30_000 });
  await expect.poll(() => api(page, (a) => a.renderInfo()?.calls ?? 0), { timeout: 60_000 }).toBeGreaterThan(0);
  await expect.poll(async () => (await walking(page))?.glb ?? "", { timeout: 30_000 }).not.toBe("");
}

async function newGame(page: Page, model: string, color: string) {
  // Selepas ada simpanan, menu menawarkan Teruskan dan Permainan Baru berada di Profil (Pelan 033).
  const teruskan = page.getByRole("button", { name: /Teruskan/ });
  const baru = page.getByRole("button", { name: /Permainan Baru/ });
  await expect(teruskan.or(baru).first()).toBeVisible({ timeout: 60_000 });
  if (await teruskan.isVisible()) await page.getByRole("button", { name: /^Profil: / }).click();
  await baru.click();
  await page.getByPlaceholder("Nama kurier...").fill("Siti");
  await pick(page, "Watak", model);
  await pick(page, "Warna seragam", color);
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(installHook);
});

test("Permainan Baru: lalai lelaki biru, pilihan berlabel dan boleh disentuh, pratonton ikut pilihan", async ({
  page,
  isMobile,
}, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`/?watak=mini&touch=${isMobile ? 1 : 0}`);
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await expect(radio(page, "Watak", "Lelaki")).toBeChecked();
  await expect(radio(page, "Warna seragam", "Biru")).toBeChecked();
  for (const [group, names] of [
    ["Watak", ["Lelaki", "Perempuan"]],
    ["Warna seragam", ["Biru", "Hijau", "Merah"]],
  ] as const)
    for (const name of names)
      expect(await touchSize(radio(page, group, name)), `${name}: kawasan sentuh`).toBeGreaterThanOrEqual(44);
  await expect(page.getByRole("img", { name: "Pratonton watak: lelaki, seragam biru" })).toBeVisible({
    timeout: 30_000,
  });
  await pick(page, "Watak", "Perempuan");
  await pick(page, "Warna seragam", "Merah");
  const preview = page.getByRole("img", { name: "Pratonton watak: perempuan, seragam merah" });
  await expect(preview).toBeVisible();
  const box = await preview.boundingBox();
  expect(box?.width ?? 0).toBeGreaterThanOrEqual(120);
  expect(box?.height ?? 0).toBeGreaterThanOrEqual(120);
  await expect(page.locator("[data-bermain]"), "permainan belum bermula").toHaveCount(0);
  const start = page.getByRole("button", { name: "Mula Misi" });
  await start.scrollIntoViewIfNeeded();
  await expect(start).toBeInViewport({ ratio: 1 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: info.outputPath("permainan-baru.png") });
  expect(errors).toEqual([]);
});

test("pilihan sampai ke dunia, kekal selepas muat semula, dan tidak boleh ditukar di Tetapan", async ({
  page,
  isMobile,
}) => {
  await page.goto(`/?watak=mini&touch=${isMobile ? 1 : 0}`);
  await newGame(page, "Perempuan", "Merah");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await inWorld(page);
  const girl = await walking(page);
  expect(girl).toMatchObject({ glb: "character-female-a", shirt: SHIRT.merah });
  expect(girl?.armReach, "tiada tongkat lengan").toBeLessThanOrEqual(0.39);

  await page.getByRole("button", { name: /Menu/ }).first().click();
  await page.getByRole("button", { name: /Tetapan/ }).click();
  await expect(page.getByRole("heading", { name: "Tetapan" })).toBeVisible();
  await expect(page.getByRole("radiogroup")).toHaveCount(0);
  await expect(page.getByLabel("Hujan")).toHaveCount(0);
  await page.waitForTimeout(1000); // tulisan simpanan
  await page.reload();
  await page.getByRole("button", { name: /Teruskan/ }).click();
  await inWorld(page);
  await expect
    .poll(() => walking(page), { timeout: 15_000 })
    .toMatchObject({ glb: "character-female-a", shirt: SHIRT.merah });
});

test("kurier perempuan: kaki di pedal, kasut tidak menunduk, tangan memegang parsel", async ({ page, isMobile }) => {
  test.skip(isMobile, "papan kekunci: desktop sahaja");
  // Kira-kira 80 s bersendirian; 90 s tidak cukup apabila dua suite berkongsi komputer.
  test.setTimeout(180_000);
  await page.goto("/?watak=mini&touch=0");
  await newGame(page, "Perempuan", "Biru");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await inWorld(page);
  await api(page, (a) => {
    a.prepareVehicleRoute("jalan");
    a.goToMotor();
  });
  await page.keyboard.press("KeyE");
  await expect.poll(() => api(page, (a) => a.state().onFoot), { timeout: 30_000 }).toBe(false);
  await api(page, (a) => {
    a.finishMotorTransition();
    a.clearLane();
  });
  await page.keyboard.down("KeyW");
  const pitches: number[] = [];
  try {
    await expect.poll(() => api(page, (a) => a.state().motorSpeed), { timeout: 30_000 }).toBeGreaterThan(2);
    for (let i = 0; i < 20; i++) {
      const gap = await api(page, (a) => a.pedalGap());
      expect(Math.max(gap?.left ?? 9, gap?.right ?? 9), "kaki ke pedal").toBeLessThanOrEqual(0.06);
      const rider = (await page.evaluate(readModels, "rider"))[0];
      expect(rider?.glb).toBe("character-female-a");
      pitches.push(rider.solePitch);
      await page.waitForTimeout(250);
    }
  } finally {
    await page.keyboard.up("KeyW");
  }
  console.log("[pilih-watak tapak kasut°]", JSON.stringify(pitches.map((p) => Math.round(p))));
  for (const pitch of pitches) expect(Math.abs(pitch), `tapak kasut ${pitch.toFixed(0)}°`).toBeLessThanOrEqual(25);

  await page.reload();
  await newGame(page, "Perempuan", "Biru");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  // Pelan 052b: simpanan daripada bahagian pertama ujian mesti disahkan sebelum ditindih.
  await page
    .getByRole("button", { name: "Ganti dan mula" })
    .click({ timeout: 5000 })
    .catch(() => {});
  await inWorld(page);
  await api(page, (a) => a.prepareCarry(1));
  await expect.poll(() => api(page, (a) => a.miniParcelGrip()?.maxGap ?? 9), { timeout: 15_000 }).toBeLessThan(0.01);
});

test("online: 3 pemain terdekat yang berjalan kaki memakai watak masing-masing dalam bajet", async ({ page }, info) => {
  const budget = info.project.name === "pixel-7" ? 80 : 110;
  await page.goto(info.project.name === "pixel-7" ? "/?watak=mini&touch=1" : "/?watak=mini");
  await expect.poll(() => page.evaluate(() => "__mks" in window)).toBe(true);
  await api(page, (a) => a.onlineDemo(7, "kaki"));
  await expect(page.locator("canvas[data-engine]")).toBeVisible({ timeout: 30_000 });
  await expect.poll(() => api(page, (a) => a.onlineWorld().remotes.length), { timeout: 15_000 }).toBe(7);
  // Tirai muat dibuka selepas bingkai pertama; sebelum itu tiada adegan untuk diukur.
  await expect
    .poll(() => page.evaluate(() => document.documentElement.dataset.dunia), { timeout: 40_000 })
    .toBe("siap");
  await expect.poll(async () => (await api(page, (a) => a.onlineWorld().remotes)).length, { timeout: 10_000 }).toBe(7);
  const near = (await api(page, (a) => a.onlineWorld().remotes)).filter((r) => r.lod === "penuh");
  expect(near).toHaveLength(3);
  expect(new Set(near.map((r) => r.look)).size, "watak Demo 1–3 berbeza").toBe(3);
  for (const { id, vk, look } of near) {
    expect(vk).toBe("kaki");
    const [model, color] = (look ?? "").split("-");
    await expect
      .poll(async () => (await page.evaluate(readModels, `pemain-${id}`))[0], { timeout: 20_000 })
      .toMatchObject({
        glb: model === "perempuan" ? "character-female-a" : "character-worker",
        shirt: SHIRT[color as keyof typeof SHIRT],
      });
  }
  await page.waitForTimeout(1000);
  const render = await api(page, (a) => a.renderInfo());
  console.log(`[online-watak ${info.project.name}]`, JSON.stringify(render));
  expect(render?.calls ?? 999, `draw call ≤ ${budget}`).toBeLessThanOrEqual(budget);
  expect(render?.triangles ?? 0).toBeGreaterThan(2500);
});
