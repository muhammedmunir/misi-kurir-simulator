import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

const [asset, origin = 'http://127.0.0.1:5183', photos] = process.argv.slice(2);
if (!asset || !/^038-preview\.[A-Za-z0-9]+$/.test(asset)) throw new Error('Nyatakan direktori ekstrak 038-preview.*');
if (photos) await mkdir(photos, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 1000, height: 740 } });
  const phases = Array.from({ length: 8 }, (_, i) => i / 8);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  for (const pose of ['basikal', 'motor', 'angkat', 'bawa', 'serah']) {
    const turning = pose === 'basikal' || pose === 'motor';
    const result = { count: 0, maxGapCm: 0, wheelVertices: 0, parcelCoreVertices: 0, heights: [], failures: [] };
    for (const steer of turning ? [-1, 0, 1] : [0]) {
      for (const phase of pose === 'motor' ? [0] : phases) {
        const url = new URL('/tools/convert/preview-038.html', origin);
        url.search = new URLSearchParams({ aset: asset, pose, belok: steer, fasa: phase });
        await page.goto(url.href);
        await page.waitForFunction(() => window.pose038, undefined, { timeout: 8000 });
        const e = await page.evaluate(() => window.pose038);
        const gap = Math.max(...e.gaps);
        const {wheelVertices, parcelCoreVertices} = e.penetration;
        result.count++;
        result.maxGapCm = Math.max(result.maxGapCm, gap);
        result.wheelVertices = Math.max(result.wheelVertices, wheelVertices);
        result.parcelCoreVertices = Math.max(result.parcelCoreVertices, parcelCoreVertices);
        if (!result.heights.includes(e.height)) result.heights.push(e.height);
        if (Math.abs(e.height - 1.75) > 1e-4 || gap > 0.1 || wheelVertices || parcelCoreVertices) {
          result.failures.push({steer, phase, gap, wheelVertices, parcelCoreVertices});
        }
        if (photos && phase === (pose === 'motor' ? 0 : 0.5)) {
          await page.screenshot({ path: `${photos}/${pose}-${steer}.png` });
        }
      }
    }
    console.log(pose, JSON.stringify(result));
    if (result.failures.length) process.exitCode = 1;
  }
  if (errors.length) {
    console.error(errors);
    process.exitCode = 1;
  }
} finally {
  await browser.close();
}
