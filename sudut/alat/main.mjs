// node sudut/alat/main.mjs [folder video]
// Main sebenar dengan papan kekunci dan tetikus; gagal jika kawalan utama rosak.
import { strict as pasti } from "node:assert";
import { buka } from "./penyemak.mjs";
const video = process.argv[2];
const { pelayar, page, log } = await buka(1280, 720, video);
const t0 = Date.now();
await page.goto("http://localhost:5190/");
await page.waitForFunction(() => window.sudut?.sedia, null, { timeout: 45000 });
console.log("sedia dalam", Date.now() - t0, "ms");
const baca = () =>
  page.evaluate(() => {
    const { pemain: p, camera: c } = window.sudut;
    return {
      x: p.pos.x,
      z: p.pos.z,
      yaw: p.kam.yaw,
      jarak: c.position.distanceTo(p.pos),
      mod: p.mod,
      laju: p.motor.laju,
    };
  });
const tekan = async (k, ms) => {
  await page.keyboard.down(k);
  await page.waitForTimeout(ms);
  await page.keyboard.up(k);
};
const seret = async (dx, dy) => {
  await page.mouse.move(640, 360);
  await page.mouse.down();
  await page.mouse.move(640 + dx, 360 + dy, { steps: 40 });
  await page.mouse.up();
};
await page.waitForTimeout(1200);
const a = await baca();
await seret(420, 20);
const b = await baca();
pasti(Math.abs(b.yaw - a.yaw) > 1, "kamera berpusing apabila diseret");
await page.waitForTimeout(600);
await seret(-420, -10);
await page.mouse.wheel(0, 700);
await page.waitForTimeout(1200);
pasti((await baca()).jarak > a.jarak + 0.8, "roda tetikus mengubah zum");
await page.mouse.wheel(0, -700);
await tekan("KeyW", 1500);
const c = await baca();
pasti(c.z < a.z - 1.2, "W berjalan ke hadapan");
await page.keyboard.press("KeyE");
await page.waitForFunction(() => window.sudut.pemain.mod === "tunggang", null, { timeout: 9000 });
await page.waitForTimeout(500);
await page.keyboard.down("KeyW");
await page.waitForTimeout(2600);
const d = await baca();
pasti(d.laju > 5, `motor memecut (${d.laju})`);
await tekan("KeyD", 260);
await page.waitForTimeout(500);
await tekan("KeyA", 420);
await page.waitForTimeout(700);
await page.keyboard.up("KeyW");
await tekan("KeyS", 1700);
await page.waitForTimeout(500);
const e = await baca();
pasti(Math.abs(e.laju) < 1.5 && e.z < d.z, "brek memperlahankan motor");
await page.waitForFunction(() => Math.abs(window.sudut.motor.laju) < 0.3, null, { timeout: 5000 });
await page.keyboard.press("KeyE");
await page.waitForFunction(() => window.sudut.pemain.mod === "jalan", null, { timeout: 6000 });
await page.keyboard.down("ShiftLeft");
await tekan("KeyS", 1500);
await page.keyboard.up("ShiftLeft");
const f = await baca();
pasti(Math.hypot(f.x - e.x, f.z - e.z) > 1.5, "boleh berjalan selepas turun");
pasti.equal(log.length, 0);
await page.context().close();
await pelayar.close();
console.log("LULUS", JSON.stringify({ memandu: d, berhenti: e, turun: f }));
