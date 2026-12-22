// Senaraikan panggilan WebGL yang menyekat lebih 60 ms semasa halaman dimulakan.
import { buka } from "./penyemak.mjs";
const { pelayar, page } = await buka();
await page.addInitScript(() => {
  window.lambat = [];
  const P = WebGL2RenderingContext.prototype;
  const nama = new WeakMap();
  const asalS = P.shaderSource;
  P.shaderSource = function (s, k) {
    nama.set(s, `${k.match(/#define SHADER_NAME (\S+)/)?.[1] ?? "?"} ${k.length}`);
    return asalS.call(this, s, k);
  };
  const prog = new WeakMap();
  const asalA = P.attachShader;
  P.attachShader = function (p, s) {
    prog.set(p, nama.get(s));
    return asalA.call(this, p, s);
  };
  for (const n of Object.getOwnPropertyNames(P)) {
    if (["shaderSource", "attachShader"].includes(n)) continue;
    const d = Object.getOwnPropertyDescriptor(P, n);
    if (typeof d.value !== "function") continue;
    P[n] = function (...a) {
      const t = performance.now();
      const h = d.value.apply(this, a);
      const l = performance.now() - t;
      if (l > 60) window.lambat.push(`${t.toFixed(0)} ${n} ${l.toFixed(0)}ms ${prog.get(a[0]) ?? ""}`);
      return h;
    };
  }
});
await page.goto("http://localhost:5190/");
await page.waitForFunction(() => window.sudut?.sedia, null, { timeout: 45000 });
await page.waitForTimeout(1500);
console.log(
  await page.evaluate(() => [...window.lambat, `program: ${window.sudut.renderer.info.programs.length}`].join("\n")),
);
await pelayar.close();
