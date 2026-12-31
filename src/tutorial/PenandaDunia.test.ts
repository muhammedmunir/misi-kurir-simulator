import { currentNavTarget } from "@/navigation/nav";
import { useDeliveryStore } from "@/store/delivery";
import { SHOP, deliveringTo } from "@/test/delivery-fixtures";
import { afterEach, expect, it, vi } from "vitest";
import { JEJAK_SEHINGGA, bentukJejak, tunjukJejak } from "./PenandaDunia";
import { titikBerjalan } from "./panduan";

const lokasi = vi.hoisted(() => ({ x: 0, z: 0 }));
const dunia = vi.hoisted(() => ({
  playerState: { getPosition: () => lokasi, isOnFoot: () => true },
  getWorldState: () => ({ motor: { x: 5, z: 6 } }),
}));
vi.mock("@/components/3d/PlayerController", () => dunia);
vi.mock("@/components/3d/player/world-state", () => dunia);

afterEach(() => useDeliveryStore.getState().reset());

it("anak panah: tutorial sentiasa, auto untuk 10 penghantaran, dan pilihan pemain selepas itu", () => {
  expect(JEJAK_SEHINGGA).toBe(10);
  expect(tunjukJejak(true, "tutup", 0)).toBe(true);
  expect(tunjukJejak(false, undefined, 9)).toBe(true);
  expect(tunjukJejak(false, "auto", 10)).toBe(false);
  expect(tunjukJejak(false, "sentiasa", 500)).toBe(true);
  expect(tunjukJejak(false, "tutup", 0)).toBe(false);
});

it("berjalan: jauh atau tangan kosong ke kenderaan, parsel di tangan ke pintu", () => {
  const session = deliveringTo([SHOP]);
  useDeliveryStore.setState({ session: { ...session, carry: undefined } });
  const pintu = currentNavTarget(session)?.position as { x: number; z: number };
  Object.assign(lokasi, { x: pintu.x + 8, z: pintu.z });
  expect(titikBerjalan()).toEqual({ x: 5, z: 6 });
  useDeliveryStore.setState({ session: { ...session, carry: [session.cargo[0].id] } });
  expect(titikBerjalan()).toMatchObject({ x: pintu.x, z: pintu.z });
  Object.assign(lokasi, { x: pintu.x + 80, z: pintu.z });
  expect(titikBerjalan()).toEqual({ x: 5, z: 6 });
});

it("setiap anak panah mempunyai tepi gelap di bawah isi kuning", () => {
  const g = bentukJejak();
  g.computeBoundingBox();
  expect(g.getAttribute("position").count).toBe(12);
  expect(g.getAttribute("color").getX(0)).toBeLessThan(0.02);
  expect(g.getAttribute("color").getX(6)).toBeGreaterThan(0.9);
  g.dispose();
});
