import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, test } from "@playwright/test";

test("gerakan dikunci ketika naik dan turun motor", async ({ page, isMobile }, testInfo) => {
  await page.goto(`/?touch=${isMobile ? 1 : 0}`, { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Kurir Ujian");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  const state = () => page.evaluate(() => window.__mks?.state());
  await expect.poll(async () => (await state())?.onFoot).toBe(true);
  await expect.poll(() => page.evaluate(() => window.__mks?.renderInfo()?.calls ?? 0)).toBeGreaterThan(0);

  await page.evaluate(() => window.__mks!.prepareScooterRide());

  const capture = process.env.CAPTURE_MOTOR === "1";
  const cdp = isMobile || capture ? await page.context().newCDPSession(page) : null;
  const images: string[] = [];
  if (capture && cdp) {
    cdp.on("Page.screencastFrame", ({ data, sessionId }) => {
      images.push(data);
      void cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
    });
  }
  const move = async (x: number, z: number) => {
    if (!isMobile || !cdp) {
      await page.keyboard.down(x > 0 ? "KeyA" : "KeyW");
      return;
    }
    const box = await page.locator(".touch-stick").boundingBox();
    if (!box) throw new Error("Joystick tidak kelihatan");
    const start = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [start] });
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: start.x - x, y: start.y - z }],
    });
  };
  const stop = async () => {
    if (isMobile && cdp) await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    else {
      await page.keyboard.up("KeyA");
      await page.keyboard.up("KeyW");
    }
  };
  const action = async () => {
    if (isMobile) await page.locator(".touch-btn--action").tap();
    else await page.keyboard.press("KeyE");
  };
  const start = (await state())?.pos;
  if (!start) throw new Error("Kedudukan awal pemain tiada");
  await move(0, 42);
  await expect.poll(async () => (await state())?.pos.z ?? 0).toBeGreaterThan(start.z + 0.25);
  await stop();
  await expect.poll(async () => (await state())?.actionLabel).toBe("NAIK MOTOR");

  const checkTransition = async (kind: "mounting" | "dismounting") => {
    const parked = (await state())?.motor;
    if (capture && cdp) {
      images.length = 0;
      await cdp.send("Page.startScreencast", { format: "png", maxWidth: 800, maxHeight: 800 });
    }
    // Baca keadaan dari peristiwa input yang sama, sebelum bingkai seterusnya.
    const immediate = page.evaluate((mobile) => {
      return new Promise<ReturnType<NonNullable<Window["__mks"]>["state"]> | undefined>((resolve) => {
        const event = mobile ? "pointerdown" : "keydown";
        const observe = (e: Event) => {
          if (
            mobile
              ? !(e.target instanceof Element && e.target.closest(".touch-btn--action"))
              : !(e instanceof KeyboardEvent && e.code === "KeyE")
          )
            return;
          window.removeEventListener(event, observe);
          resolve(window.__mks?.state());
        };
        window.addEventListener(event, observe);
        document.documentElement.dataset.observeMotor = "ready";
      });
    }, isMobile);
    await expect(page.locator("html")).toHaveAttribute("data-observe-motor", "ready");
    await page.locator("html").evaluate((element) => delete element.dataset.observeMotor);
    await action();
    const initial = await immediate;
    expect(initial?.motorTransition).toBe(kind);
    expect(initial?.onFoot).toBe(kind === "dismounting");
    expect(initial?.motor).toEqual(parked);
    if (isMobile && cdp) {
      // Hantar sentuhan semasa animasi tanpa menunggu butang aktif semula.
      const box = await page.locator(".touch-btn--action").boundingBox();
      if (!box) throw new Error("Butang tindakan tidak kelihatan");
      const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    } else {
      await action();
    }
    await move(0, 42);
    try {
      const frames = await page.evaluate(async () => {
        const states = [];
        for (let i = 0; i < 3; i++) {
          await new Promise(requestAnimationFrame);
          states.push(window.__mks?.state());
        }
        return states;
      });
      for (const frame of frames) {
        expect(frame?.motorTransition).toBe(kind);
        expect(frame?.onFoot).toBe(initial?.onFoot);
        expect(frame?.pos).toEqual(initial?.pos);
        expect(frame?.motor).toEqual(parked);
      }
    } finally {
      await stop();
    }
    await expect.poll(async () => (await state())?.motorTransition).toBeNull();
    if (capture && cdp) {
      await cdp.send("Page.stopScreencast");
      const unique = [...new Set(images)];
      expect(unique.length).toBeGreaterThanOrEqual(8);
      const folder = join(
        ".playwright-mcp",
        "plan-031",
        `motor-${kind === "mounting" ? "naik" : "turun"}-${testInfo.project.name}`,
      );
      await mkdir(folder, { recursive: true });
      for (let i = 0; i < 8; i++) {
        const index = Math.round((i * (unique.length - 1)) / 7);
        await writeFile(join(folder, `${i}.png`), Buffer.from(unique[index], "base64"));
      }
    }
    return initial;
  };

  const mount = await checkTransition("mounting");
  await move(0, 42);
  await expect.poll(async () => (await state())?.pos.z ?? 0).toBeGreaterThan((mount?.pos.z ?? 0) + 0.35);
  await stop();
  await expect.poll(async () => (await state())?.actionLabel).toBe("TURUN MOTOR");
  await expect.poll(async () => (await state())?.motorSpeed).toBe(0);
  await checkTransition("dismounting");
  expect((await state())?.onFoot).toBe(true);
});
