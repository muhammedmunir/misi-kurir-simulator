// Ukur kadar bingkai 1920x1080 pada GPU sebenar: berdiri, berjalan dan memandu.
import { buka } from "./penyemak.mjs";
const { pelayar, page } = await buka();
await page.goto("http://localhost:5190/");
await page.waitForFunction(() => window.sudut?.sedia, null, { timeout: 45000 });
await page.waitForTimeout(2000);
const ukur = (ms) =>
  page.evaluate(async (ms) => {
    const t = [];
    let l = performance.now();
    const t0 = l;
    await new Promise((r) => {
      const f = () => {
        const k = performance.now();
        t.push(k - l);
        l = k;
        if (k - t0 < ms) requestAnimationFrame(f);
        else r();
      };
      requestAnimationFrame(f);
    });
    t.sort((a, b) => a - b);
    return {
      purata: +((t.length * 1000) / (l - t0)).toFixed(1),
      p95ms: +t[Math.floor(t.length * 0.95)].toFixed(1),
      terburuk: +t.at(-1).toFixed(1),
    };
  }, ms);
console.log("berdiri", await ukur(3000));
await page.keyboard.down("KeyW");
console.log("berjalan", await ukur(2500));
await page.keyboard.up("KeyW");
await page.evaluate(() => {
  window.sudut.pemain.masaNaik = 0.95;
});
await page.waitForTimeout(700);
await page.keyboard.down("KeyW");
console.log("memandu", await ukur(6000));
console.log(
  await page.evaluate(() => {
    const g = window.sudut.renderer.getContext();
    return g.getParameter(g.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL);
  }),
);
await pelayar.close();
