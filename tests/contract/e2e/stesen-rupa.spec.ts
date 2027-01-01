/**
 * E2E Pelan 053 — stesen minyak, cas dan tukar bateri. Ditulis oleh perancang. Pelaksana TIDAK boleh menyunting fail ini.
 *
 * Babak: kumpulan bernama `stesen-minyak`, `stesen-cas-1`, `stesen-cas-2`, `stesen-tukar-1`, berpusat pada kedudukan stesen.
 * Panel minyak: butang "Isi RM10", "Isi RM20", "Isi minyak · RM…"; `meter` bernama "Tangki" (nilai dalam liter).
 * Panel cas dan tukar: `meter` bernama "Bateri" (peratus).
 */
import { type Page, expect, test } from "@playwright/test";

// biome-ignore lint/suspicious/noExplicitAny: objek dev dan three.js
type Any = any;
const STATIONS = ["stesen-minyak", "stesen-cas-1", "stesen-cas-2", "stesen-tukar-1"];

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

async function start(page: Page, isMobile: boolean, vehicle: string) {
  await page.goto(`/?touch=${isMobile ? 1 : 0}`);
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Stesen");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  await expect
    .poll(() => page.evaluate(() => (window as Any).__mks?.renderInfo()?.calls ?? 0), { timeout: 60_000 })
    .toBeGreaterThan(0);
  await page.evaluate(() => {
    (window as Any).__mks.kurierLama(20);
    (window as Any).__mks.setMoney(50_000);
    (window as Any).__mks.goTo("zone-pickup-1");
  });
  await expect
    .poll(() => page.evaluate(() => (window as Any).__mks.state().nearbyZoneId), { timeout: 15_000 })
    .toBe("zone-pickup-1");
  await page.evaluate((id) => {
    (window as Any).__mks.beliKenderaan(id);
    (window as Any).__mks.gunaKenderaan(id);
  }, vehicle);
}

const press = async (page: Page, isMobile: boolean, label: string | RegExp) => {
  await expect
    .poll(() => page.evaluate(() => (window as Any).__mks.state().actionLabel), { timeout: 15_000 })
    .toMatch(label);
  if (isMobile) await page.getByRole("button", { name: label }).first().tap();
  else await page.keyboard.press("KeyE");
};

test("setiap stesen terperinci, jimat dan tidak menghalang kenderaan", async ({ page, isMobile }, info) => {
  await start(page, isMobile, "e-moto-pantas");
  const stats = await page.evaluate((names) => {
    for (const root of (window as Any).__kontrakRoots) {
      const scene = root.containerInfo?.getState?.().scene;
      if (!scene?.getObjectByName(names[0])) continue;
      return names.map((name) => {
        const group = scene.getObjectByName(name);
        if (!group) return { name, meshes: 0, triangles: 0, top: 0, blocked: -1 };
        group.updateWorldMatrix(true, true);
        let [meshes, triangles, top, blocked] = [0, 0, 0, 0];
        group.traverse((o: Any) => {
          if (!o.isMesh) return;
          meshes++;
          const { position } = o.geometry.attributes;
          const copies = o.isInstancedMesh ? o.count : 1;
          triangles += ((o.geometry.index?.count ?? position.count) / 3) * copies;
          const v = o.position.clone();
          const m = o.matrixWorld.clone();
          for (let k = 0; k < copies; k++) {
            if (o.isInstancedMesh) {
              o.getMatrixAt(k, m);
              m.premultiply(o.matrixWorld);
            } else m.copy(o.matrixWorld);
            for (let i = 0; i < position.count; i++) {
              v.fromBufferAttribute(position, i).applyMatrix4(m);
              top = Math.max(top, v.y);
              const x = Math.abs(v.x - group.position.x);
              const z = Math.abs(v.z - group.position.z);
              if (x < 1.2 && z < 1.2 && v.y > 0.12 && v.y < 2.6) blocked++;
            }
          }
        });
        return { name, meshes, triangles, top, blocked };
      });
    }
    return [];
  }, STATIONS);
  console.log(`[stesen ${info.project.name}]`, JSON.stringify(stats));
  expect(stats.map((s) => s.name)).toEqual(STATIONS);
  for (const s of stats) {
    expect(s.meshes, `${s.name}: mesh`).toBeGreaterThan(0);
    expect(s.meshes, `${s.name}: mesh`).toBeLessThanOrEqual(5);
    expect(s.triangles, `${s.name}: perincian`).toBeGreaterThanOrEqual(1200);
    expect(s.triangles, `${s.name}: had segi tiga`).toBeLessThanOrEqual(6000);
    expect(s.top, `${s.name}: kanopi setinggi kenderaan besar`).toBeGreaterThanOrEqual(4.2);
    expect(s.blocked, `${s.name}: ruang parkir kosong`).toBe(0);
  }
  const budget = isMobile ? 80 : 110;
  for (const name of STATIONS) {
    await page.evaluate((id) => {
      const mks = (window as Any).__mks;
      if (id === "stesen-minyak") mks.parkAtPump();
      else mks.parkAtCharger(id);
    }, name);
    await page.waitForTimeout(3000);
    const { calls } = await page.evaluate(() => (window as Any).__mks.renderInfo());
    await page.screenshot({ path: info.outputPath(`${name}.png`) });
    expect(calls, `${name}: draw call`).toBeLessThanOrEqual(budget);
  }
});

test("panel minyak: RM10, RM20, penuh dan meter tangki", async ({ page, isMobile }) => {
  await start(page, isMobile, "hatchback-13");
  await page.evaluate(() => {
    (window as Any).__mks.setActiveFuel(0);
    (window as Any).__mks.parkAtPump();
  });
  await press(page, isMobile, /ISI MINYAK/);
  const panel = page.getByRole("region", { name: "Isi minyak / Cas" });
  const meter = panel.getByRole("meter", { name: "Tangki" });
  const money = () => page.evaluate(() => (window as Any).__mks.state().money as number);
  const litres = async () => Number(await meter.getAttribute("aria-valuenow"));
  await expect(meter).toBeVisible();
  const before = await money();
  const pilihan = panel.getByRole("button", { name: /^Isi / });
  const saizSentuh = async () => {
    for (const button of await panel.getByRole("button").all())
      expect((await button.boundingBox())?.height ?? 0, "kawasan sentuh").toBeGreaterThanOrEqual(isMobile ? 44 : 32);
  };
  // Semasa minyak mengalir hanya meter dan Tutup yang tinggal; menutup panel tidak membatalkan minyak yang dibayar.
  const isi = async (name: RegExp) => {
    await panel.getByRole("button", { name }).click();
    await expect(pilihan).toHaveCount(0);
    await expect(meter).toBeVisible();
    await saizSentuh();
    await panel.getByRole("button", { name: "Tutup" }).click();
    await expect(panel).toBeHidden();
    await press(page, isMobile, /ISI MINYAK/);
  };
  await saizSentuh();
  await isi(/^Isi RM10/);
  expect(await money()).toBeCloseTo(before - 10, 2);
  await expect.poll(litres, { timeout: 5000 }).toBeCloseTo(10 / 2.05, 0);
  await isi(/^Isi RM20/);
  expect(await money()).toBeCloseTo(before - 30, 2);
  await panel.getByRole("button", { name: /^Isi minyak ·/ }).click();
  await expect(pilihan).toHaveCount(0);
  await expect.poll(litres).toBe(30);
});

test("panel cas dan tukar bateri mempunyai meter bateri", async ({ page, isMobile }) => {
  await start(page, isMobile, "e-moto-pantas");
  for (const [id, name] of [
    ["stesen-cas-1", "Stesen cas"],
    ["stesen-tukar-1", "Stesen tukar bateri"],
  ]) {
    await page.evaluate((station) => {
      (window as Any).__mks.setActiveFuel(0.5);
      (window as Any).__mks.parkAtCharger(station);
    }, id);
    await press(page, isMobile, /CAS|TUKAR/);
    const panel = page.getByRole("region", { name });
    await expect(panel.getByRole("meter", { name: "Bateri" })).toBeVisible({ timeout: 15_000 });
    await panel.getByRole("button", { name: "Tutup" }).click();
    await expect(panel).toHaveCount(0);
  }
});
