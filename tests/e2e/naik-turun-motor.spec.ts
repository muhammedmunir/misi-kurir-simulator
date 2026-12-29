import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, test } from "@playwright/test";

test("gerakan dikunci ketika naik dan turun motor", async ({ page, isMobile }, testInfo) => {
  // 30 hingga 47 s apabila bersendirian; 90 s tidak cukup apabila dua suite berkongsi komputer.
  test.setTimeout(180_000);
  const capture = process.env.CAPTURE_MOTOR === "1";
  // Hadkan kerja raster SwiftShader; pengukuran peralihan tidak bergantung pada resolusi.
  if (!isMobile && !capture) await page.setViewportSize({ width: 640, height: 360 });
  await page.goto("/?touch=1", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /Permainan Baru/ }).click();
  await page.getByPlaceholder("Nama kurier...").fill("Kurir Ujian");
  await page.getByRole("button", { name: "Mula Misi" }).click();
  const state = () => page.evaluate(() => window.__mks?.state());
  await expect.poll(async () => (await state())?.onFoot).toBe(true);
  await expect
    .poll(() => page.evaluate(() => window.__mks?.renderInfo()?.calls ?? 0), { timeout: 45_000 })
    .toBeGreaterThan(0);

  await page.evaluate(() => {
    window.__mks!.prepareScooterRide();
    // Melanggar kereta di hadapan menjatuhkan penunggang, dan butang tindakan ditahan sehingga dia bangun.
    window.__mks!.clearLane();
  });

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
    const gas = page.locator(".touch-btn--gas");
    const box = await ((await gas.count()) ? gas : page.locator(".touch-stick")).boundingBox();
    if (!box) throw new Error("Kawalan sentuh tidak kelihatan");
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
  const brakeButton = page.locator(".touch-btn--brake");
  // setPointerCapture memerlukan penuding aktif; PointerEvent sintetik tidak menciptanya.
  const releaseBrake = async () => {
    if (isMobile && cdp) await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    else await page.mouse.up();
  };
  const pressBrake = async () => {
    if (isMobile && cdp) {
      const box = await brakeButton.boundingBox();
      if (!box) throw new Error("Butang BREK tidak kelihatan");
      const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [center] });
    } else {
      await brakeButton.hover();
      await page.mouse.down();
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
    // Satu `page.evaluate` memiliki KEDUA-duanya: baca keadaan E#1 dan kumpul
    // sampel semasa peralihan berjalan.
    //
    // Menggabungkan kedua-duanya dalam satu pendengar peristiwa adalah wajib,
    // bukan kemas kini keselesaan. Diukur pada Chromium headless (~1–4 FPS):
    // `page.keyboard.press("KeyE")` sampai ke halaman ~0.6 s selepas panggilan
    // `evaluate` dikembalikan, dan gelung `setTimeout(tick, 40)` pertama sempat
    // berjalan ~2.4 s kemudian — peralihan turun 0.8 s sudah lama tamat, jadi
    // pengambil lama merekodkan 0 sampel dan ujian gagal pada
    // `expect(frames.length).toBeGreaterThan(0)`. Dengan pendengar, sampel
    // pertama diambil dalam dispatch peristiwa yang sama seperti E#1: mustahil
    // terlepas, apa pun kadar frame.
    //
    // Tekanan E KEDUA dihantar dari dalam halaman sebaik sampel pertama
    // direkodkan (lihat `pressSecond`): pada mesin perlahan perjalanan
    // Playwright → halaman mengambil ~0.7–1.3 s, jadi tekanan dari luar boleh
    // sampai selepas peralihan tamat dan menjadi tekanan naik/turun yang sah.
    const observed = page.evaluate(
      (mobile) =>
        new Promise<{
          initial: ReturnType<NonNullable<Window["__mks"]>["state"]> | undefined;
          frames: {
            kind: string;
            onFoot: boolean;
            pos: { x: number; y: number; z: number };
            motor: { x: number; z: number; heading: number };
            elapsed: number;
            wall: number;
            total: number;
            afterSecond: boolean;
          }[];
        }>((resolve) => {
          const frames: {
            kind: string;
            onFoot: boolean;
            pos: { x: number; y: number; z: number };
            motor: { x: number; z: number; heading: number };
            elapsed: number;
            wall: number;
            total: number;
            afterSecond: boolean;
          }[] = [];
          const deadline = performance.now() + 8000;
          let initial: ReturnType<NonNullable<Window["__mks"]>["state"]> | undefined;
          let pressedSecond = false;
          let secondWall = 0;
          let settled = false;

          /** Rekod satu sampel semasa peralihan masih berjalan. */
          const record = (s: NonNullable<ReturnType<NonNullable<Window["__mks"]>["state"]>>) => {
            const timing = s.transitionTiming;
            frames.push({
              kind: s.motorTransition ?? "",
              onFoot: s.onFoot,
              pos: s.pos,
              motor: s.motor,
              elapsed: timing?.elapsed ?? 0,
              wall: performance.now(),
              total: timing ? timing.approachTime + timing.duration : 0,
              afterSecond: pressedSecond && performance.now() >= secondWall,
            });
          };

          /**
           * Tekanan kedua mesti sampai semasa peralihan masih berjalan supaya
           * `interactPaused()` benar-benar mengabaikannya. Dihantar secara
           * sintetik supaya sama untuk desktop dan sentuh.
           */
          function pressSecond() {
            pressedSecond = true;
            secondWall = performance.now();
            if (mobile) {
              const button = document.querySelector<HTMLButtonElement>(".touch-btn--action");
              button?.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, isPrimary: true }));
              button?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
            } else {
              window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyE", bubbles: true }));
            }
          }

          function finish() {
            if (settled) return;
            settled = true;
            window.removeEventListener(event, onFirst);
            resolve({ initial, frames });
          }

          /** E#1: baca keadaan dari peristiwa input yang sama, sebelum bingkai seterusnya. */
          const onFirst = (e: Event) => {
            if (
              mobile
                ? !(e.target instanceof Element && e.target.closest(".touch-btn--action"))
                : !(e instanceof KeyboardEvent && e.code === "KeyE")
            )
              return;
            initial = window.__mks?.state();
            const s = initial;
            // Sampel pertama dan tekanan kedua dalam dispatch yang sama: peralihan
            // pasti masih aktif di sini kerana `stepTransition` hanya berjalan
            // dalam `useFrame`, yang belum sempat bermula.
            if (s && s.motorTransition !== null) {
              record(s);
              pressSecond();
              record(window.__mks!.state()!);
            }
            // Selesaikan awal sebaik peralihan tamat selepas sampel pertama.
            // Tanpa ini pengambil menunggu 8 s penuh DAN ujian menahan KeyW
            // selama itu: motor memecut ~22 m/s, dan drag sahaja mengambil
            // ~8.4 s untuk turun ke bawah 1 m/s (diukur probe-stop51) — lebih
            // daripada poll 5 s pada `actionLabel` di luar, jadi ujian gagal.
            // Deadline kekal sebagai sandaran jika peralihan tidak pernah
            // bermula (0 sampel) atau tergantung.
            const tick = () => {
              const now = window.__mks?.state();
              if (!now) return;
              if (now.motorTransition !== null) record(now);
              if ((frames.length > 0 && now.motorTransition === null) || performance.now() >= deadline) finish();
              else setTimeout(tick, 40);
            };
            setTimeout(tick, 40);
          };

          const event = mobile ? "pointerdown" : "keydown";
          window.addEventListener(event, onFirst);
          document.documentElement.dataset.observeMotor = "ready";
        }),
      isMobile,
    );
    await expect(page.locator("html")).toHaveAttribute("data-observe-motor", "ready");
    await page.locator("html").evaluate((element) => delete element.dataset.observeMotor);
    await action();
    const { initial, frames } = await observed;
    expect(initial?.motorTransition).toBe(kind);
    expect(initial?.onFoot).toBe(kind === "dismounting");
    expect(initial?.motor).toEqual(parked);
    await move(0, 42);
    try {
      // Bukti jam simulasi (substep `frame.ts`) kini diuji secara deterministik
      // dalam `src/components/3d/player/frame.test.ts` (vitest, kod produksi
      // sebenar): satu bingkai mensimulasikan seluruh delta sehingga had 0.25 s,
      // gelung berhenti pada `progress === 1`, dan delta panjang diklimkan pada
      // 0.25 s (5 substep 0.05 s) supaya satu bingkai tidak mensimulasikan masa
      // jauh lebih panjang daripada masa nyatanya pada mesin perlahan.
      expect(frames.length).toBeGreaterThan(0);
      // Sekurang-kurangnya satu sampel mesti diambil SELEPAS tekanan kedua:
      // itulah sampel yang membuktikan peralihan tidak berubah walaupun E ditekan.
      expect(frames.some((frame) => frame.afterSecond)).toBe(true);
      for (const frame of frames) {
        expect(frame.kind).toBe(kind);
        expect(frame.onFoot).toBe(initial?.onFoot);
        expect(frame.pos).toEqual(initial?.pos);
        expect(frame.motor).toEqual(parked);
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
  // Motor masih bergerak selepas 0.35 m pertama (diukur 3.4 → 6.3 m/s):
  // `getActionButton` betul memaparkan "BERHENTI DULU" selama
  // `|speed| >= DISMOUNT_MAX_SPEED` (1 m/s), jadi ujian mesti benar-benar
  // memberhenti motor dahulu, bukan hanya melepaskan kekunci.
  //
  // Brek kaki (S) TIDAK boleh dipakai di sini: pada laju < 0.3 m/s ia bertukar
  // menjadi pecut undur (`reverseAccel` 3 m/s²), jadi laju terus menjadi negatif
  // (diukur −0.142 m/s) dan `motorSpeed` tidak pernah tepat 0. Brek tangan
  // (`handBrake` 30 m/s², `towardZero`) mengunci laju tepat pada 0 — itulah
  // kelakuan yang diluluskan kontrak 009 ("butang BREK memberhentikan motor").
  await pressBrake();
  try {
    await expect(brakeButton).toHaveAttribute("data-active", "true");
    await expect.poll(async () => (await state())?.motorSpeed ?? -1, { timeout: 30_000 }).toBe(0);
  } finally {
    await releaseBrake();
  }
  await expect.poll(async () => (await state())?.actionLabel).toBe("TURUN MOTOR");
  await expect.poll(async () => (await state())?.motorSpeed).toBe(0);
  await checkTransition("dismounting");
  expect((await state())?.onFoot).toBe(true);
});
