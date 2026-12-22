/**
 * Pelan 052 — pilih watak kurier (lelaki/perempuan) dan warna seragam. Ditulis oleh perancang.
 * C9 TIDAK boleh menyunting fail ini.
 *
 * API yang dituntut:
 * - `src/data/courier-look.ts` (tiada import three/React; dipakai oleh pelayan bilik juga):
 *   `COURIER_MODELS = ["lelaki", "perempuan"]`, `COURIER_COLORS = ["biru", "hijau", "merah"]`,
 *   `type CourierLook = { model; color }`, `DEFAULT_COURIER_LOOK = { model: "lelaki", color: "biru" }`,
 *   `lookCode(look): string` → "perempuan-merah", `isLookCode(raw: unknown): raw is string`,
 *   `courierLookOf(raw: unknown): CourierLook` (kod tidak sah atau tiada → lalai).
 * - `src/components/3d/courier-look-mesh.ts`:
 *   `courierUrl(look): string`, `dressCourier(root, look): void` — dipanggil SEBELUM `buildMiniCourierRig`.
 *   Membuang tongkat lengan `character-female-a` (kurier memerlukan dua tangan bebas) dan mewarnakan baju.
 *   Geometri GLB asal (dikongsi dengan penerima) tidak boleh berubah.
 * - `Player.look?: string` (kod), `createNewGame(name, look?)`, `HelloMessage.look?` dan `RoomPlayer.look?`.
 *   PROTOCOL_VERSION dan SAVE_VERSION kekal 1.
 */
import { courierUrl, dressCourier } from "@/components/3d/courier-look-mesh";
import { buildMiniCourierRig } from "@/components/3d/mini-courier-rig";
import {
  COURIER_COLORS,
  COURIER_MODELS,
  type CourierLook,
  DEFAULT_COURIER_LOOK,
  courierLookOf,
  isLookCode,
  lookCode,
} from "@/data/courier-look";
import { type HelloMessage, PROTOCOL_VERSION, parseClientMessage } from "@/online/protocol";
import { RoomCore } from "@/online/room-core";
import { SAVE_VERSION, buildSave, validateSave } from "@/save/save-schema";
import { useGameStateStore } from "@/store/gamestate";
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { beforeEach, describe, expect, it } from "vitest";

const NODE_FS = "node:fs";
type NodeFs = { readFileSync(path: string): Uint8Array };
const { readFileSync } = (await import(/* @vite-ignore */ NODE_FS)) as NodeFs;

/** Muat GLB tanpa tekstur (jsdom tiada pemuat imej); UV dan rangka kekal. */
async function load(url: string): Promise<T.Group> {
  const file = Uint8Array.from(readFileSync(`public${url}`));
  const view = new DataView(file.buffer);
  const size = view.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(file.subarray(20, 20 + size)));
  for (const key of ["images", "textures", "samplers", "materials", "animations"]) delete json[key];
  json.extensionsUsed = [];
  json.extensionsRequired = [];
  for (const mesh of json.meshes) for (const primitive of mesh.primitives) primitive.material = undefined;
  let text = JSON.stringify(json);
  while (text.length % 4) text += " ";
  const head = new TextEncoder().encode(text);
  const rest = file.subarray(20 + size);
  const out = new Uint8Array(20 + head.length + rest.length);
  out.set(file.subarray(0, 20));
  out.set(head, 20);
  out.set(rest, 20 + head.length);
  const header = new DataView(out.buffer);
  header.setUint32(8, out.length, true);
  header.setUint32(12, head.length, true);
  return (await new GLTFLoader().parseAsync(out.buffer, "")).scene;
}

const looks: CourierLook[] = COURIER_MODELS.flatMap((model) => COURIER_COLORS.map((color) => ({ model, color })));
const body = (root: T.Object3D) => root.getObjectByName("body-mesh") as T.SkinnedMesh;

/** Verteks yang dilukis sahaja: tulang dominan, kedudukan rehat, petak warna atlas (16 × 4). */
function drawn(root: T.Object3D) {
  const mesh = body(root);
  const { position, uv, skinIndex, skinWeight } = mesh.geometry.attributes;
  const index = mesh.geometry.index;
  const used = new Set(Array.from({ length: index?.count ?? position.count }, (_, i) => index?.getX(i) ?? i));
  return [...used].map((v) => {
    const slot = [0, 1, 2, 3].reduce((a, b) => (skinWeight.getComponent(v, b) > skinWeight.getComponent(v, a) ? b : a));
    return {
      bone: mesh.skeleton.bones[skinIndex.getComponent(v, slot)].name,
      x: position.getX(v),
      cell: `${Math.floor(uv.getX(v) * 16)}:${Math.floor(uv.getY(v) * 4)}`,
    };
  });
}

/** Petak atlas yang paling banyak dipakai oleh badan baju. */
function shirt(root: T.Object3D): string {
  const count = new Map<string, number>();
  // Tali pinggang (1:2) ialah mesh torso tersendiri dan bukan baju.
  for (const { bone, cell } of drawn(root))
    if (bone === "torso" && cell !== "1:2") count.set(cell, (count.get(cell) ?? 0) + 1);
  return [...count].sort((a, b) => b[1] - a[1])[0][0];
}

describe("A — jenis dan kod watak", () => {
  it("dua watak, tiga warna, kod pergi-balik; nilai rosak kembali kepada lalai", () => {
    expect([...COURIER_MODELS]).toEqual(["lelaki", "perempuan"]);
    expect([...COURIER_COLORS]).toEqual(["biru", "hijau", "merah"]);
    expect(DEFAULT_COURIER_LOOK).toEqual({ model: "lelaki", color: "biru" });
    expect(lookCode({ model: "perempuan", color: "merah" })).toBe("perempuan-merah");
    for (const look of looks) {
      expect(isLookCode(lookCode(look))).toBe(true);
      expect(courierLookOf(lookCode(look))).toEqual(look);
    }
    for (const bad of [undefined, null, 3, "", "perempuan", "perempuan-ungu", "alien-biru", "lelaki-biru-x", {}]) {
      expect(isLookCode(bad)).toBe(false);
      expect(courierLookOf(bad)).toEqual(DEFAULT_COURIER_LOOK);
    }
  });
});

describe("B — model kurier", () => {
  it("lelaki kekal pekerja bertopi; perempuan memakai character-female-a", () => {
    expect(courierUrl(DEFAULT_COURIER_LOOK)).toBe("/models/mini-characters/character-worker.glb");
    expect(courierUrl({ model: "perempuan", color: "hijau" })).toBe("/models/mini-characters/character-female-a.glb");
  });

  it("kurier perempuan tiada tongkat lengan dan geometri GLB asal tidak berubah", async () => {
    const source = await load(courierUrl({ model: "perempuan", color: "biru" }));
    const before = drawn(source);
    expect(Math.max(...before.map(({ x }) => Math.abs(x))), "GLB asal: tongkat hingga 0.55").toBeGreaterThan(0.5);
    const courier = cloneSkinned(source);
    dressCourier(courier, { model: "perempuan", color: "merah" });
    const arms = drawn(courier).filter(({ bone }) => bone.startsWith("arm-"));
    expect(arms.length).toBeGreaterThan(150); // lengan dan tangan masih ada
    expect(Math.max(...arms.map(({ x }) => Math.abs(x)))).toBeLessThanOrEqual(0.39);
    expect(
      arms.filter(({ cell }) => cell === "5:3" || cell === "1:1"),
      "bahagian tongkat (biru/kelabu) di lengan",
    ).toEqual([]);
    expect(drawn(source)).toEqual(before);
  });

  it("selepas rangka IK dibina, capaian tangan dan kaki perempuan setanding lelaki", async () => {
    const reach = async (model: CourierLook["model"]) => {
      const root = cloneSkinned(await load(courierUrl({ model, color: "biru" })));
      dressCourier(root, { model, color: "biru" });
      buildMiniCourierRig(root);
      root.updateMatrixWorld(true);
      const at = (name: string) =>
        root.getObjectByName(name)?.getWorldPosition(new T.Vector3()) ?? new T.Vector3(9, 9, 9);
      return ["tangan-1", "tangan--1", "kasut-1", "kasut--1"].map(at);
    };
    const [man, woman] = [await reach("lelaki"), await reach("perempuan")];
    for (const [i, p] of man.entries()) expect(p.distanceTo(woman[i]), `sendi ${i}`).toBeLessThanOrEqual(0.02);
  });

  it("setiap warna seragam berbeza, dan warna yang sama untuk kedua-dua watak", async () => {
    for (const model of COURIER_MODELS) {
      const source = await load(courierUrl({ model, color: "biru" }));
      const cells = COURIER_COLORS.map((color) => {
        const root = cloneSkinned(source);
        dressCourier(root, { model, color });
        return shirt(root);
      });
      // Petak atlas colormap.png: biru 1:1, hijau 9:2, merah 15:2.
      expect(cells, model).toEqual(["1:1", "9:2", "15:2"]);
    }
  });
});

describe("C — simpanan", () => {
  beforeEach(() => useGameStateStore.getState().createNewGame("Ujian"));

  it("permainan baru menyimpan watak; tanpa pilihan kekal lalai", () => {
    expect(courierLookOf(useGameStateStore.getState().player?.look)).toEqual(DEFAULT_COURIER_LOOK);
    useGameStateStore.getState().createNewGame("Siti", "perempuan-hijau");
    expect(useGameStateStore.getState().player).toMatchObject({ name: "Siti", look: "perempuan-hijau" });
    const result = validateSave(JSON.parse(JSON.stringify(buildSave(1))));
    expect(SAVE_VERSION).toBe(1);
    expect(result.ok && result.save.player.look).toBe("perempuan-hijau");
  });

  it("simpanan lama tanpa watak, atau dengan watak rosak, masih boleh dimuat sebagai lalai", () => {
    for (const look of [undefined, "alien-ungu", 7]) {
      const save = JSON.parse(JSON.stringify(buildSave(1)));
      save.player.look = look;
      const result = validateSave(save);
      expect(result.ok, String(look)).toBe(true);
      expect(result.ok && courierLookOf(result.save.player.look)).toEqual(DEFAULT_COURIER_LOOK);
    }
  });
});

describe("D — online", () => {
  const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
  const hello = (n: number, look?: string): HelloMessage => ({
    t: "hello",
    v: PROTOCOL_VERSION,
    playerId: id(n),
    secret: String(n).repeat(32).slice(0, 32),
    name: `Pemain ${n}`,
    ...(look === undefined ? {} : { look }),
  });

  it("hello membawa watak; nilai rosak diabaikan tanpa menolak pemain; klien lama diterima", () => {
    expect(PROTOCOL_VERSION).toBe(1);
    expect(parseClientMessage(JSON.stringify(hello(1, "perempuan-merah")))).toEqual(hello(1, "perempuan-merah"));
    expect(parseClientMessage(JSON.stringify(hello(1)))).toEqual(hello(1));
    for (const look of ["alien-ungu", 5, "x".repeat(500), null]) {
      const parsed = parseClientMessage(JSON.stringify({ ...hello(1), look }));
      expect(parsed).toEqual(hello(1));
      expect(parsed && "look" in parsed && parsed.look !== undefined).toBe(false);
    }
  });

  it("bilik memberitahu watak semua pemain, mengekalkannya apabila pemain menyambung semula, dan mengingatinya selepas tidur", () => {
    const room = new RoomCore("ABCDEF", 0);
    room.hello("s1", hello(1), "h1", 1);
    const second = room.hello("s2", hello(2, "perempuan-hijau"), "h2", 2);
    const sent = (out: typeof second.out, to: string) => out.filter((o) => o.to.includes(to)).map((o) => o.msg);
    const siti = { id: id(2), name: "Pemain 2", look: "perempuan-hijau" };
    expect(sent(second.out, "s1")).toEqual([{ t: "join", player: siti }]);
    expect(sent(second.out, "s2")[0]).toMatchObject({ players: [{ id: id(1), name: "Pemain 1" }, siti] });
    expect(new RoomCore("ABCDEF", 0, room.snapshot()).players()).toContainEqual(siti);

    // Pemilik 2026-12-22: watak yang sudah dipilih tidak boleh ditukar.
    const again = room.hello("s3", hello(2, "lelaki-merah"), "h2", 3);
    expect(again.ok).toBe(true);
    expect(sent(again.out, "s1")).toEqual([]);
    expect(room.players()).toContainEqual(siti);
  });
});
