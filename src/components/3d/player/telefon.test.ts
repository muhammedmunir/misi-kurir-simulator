import { DELIVERY_ZONES } from "@/lib/delivery-system";
import { setMapOpen } from "@/lib/profile-panel";
import { useDeliveryStore } from "@/store/delivery";
import { bidikFoto, lupakanFoto, useFoto } from "@/store/foto";
import { useGameStateStore } from "@/store/gamestate";
import { telefonBuka } from "@/store/telefon-buka";
import { Bone, Object3D, PerspectiveCamera, Vector3 } from "three";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useCharacterSet } from "../character-style";
import { hentiFoto, kameraFoto } from "./foto-bukti";
import { playerMutable as s } from "./state";
import { arahMeja, kameraTelefon, pegangTelefon, poseTelefon, pulihKameraTelefon, telefon } from "./telefon";

const meja = DELIVERY_ZONES[0].position;
const set = useCharacterSet.getState().id;
const asal = { pos: { ...s.pos }, onFoot: s.onFoot };
const panel = (panelOpen: boolean, carry: string[] = []) =>
  useDeliveryStore.setState((d) => ({ session: { ...d.session, panelOpen, carry } }));

function kurier() {
  const akar = new Object3D();
  akar.position.copy(s.pos);
  for (const sisi of [1, -1]) {
    let induk: Object3D = akar;
    for (const [nama, x, y] of [
      ["shoulder", sisi * 0.2, 1.4],
      ["elbow", 0, -0.28],
      ["wrist", 0, -0.26],
    ] as const) {
      const tulang = new Bone();
      tulang.name = `${nama}${sisi}`;
      tulang.position.set(x, y, 0);
      induk.add(tulang);
      induk = tulang;
    }
  }
  return akar;
}

beforeEach(() => {
  s.onFoot = true;
  s.transition = null;
  s.pos.set(meja.x, 0, meja.z - 1.8);
  useCharacterSet.setState({ id: "realistik" });
});
afterEach(() => {
  panel(false);
  for (let i = 0; i < 20; i++) poseTelefon(new Object3D(), 0.1);
  hentiFoto();
  useCharacterSet.setState({ id: set });
  s.pos.copy(asal.pos as Vector3);
  s.onFoot = asal.onFoot;
});

describe("telefon di meja isihan", () => {
  it("diangkat apabila panel dibuka, disimpan apabila ditutup, dan FOV kamera kembali", () => {
    const akar = kurier();
    const kamera = new PerspectiveCamera(50, 16 / 9);
    kamera.position.set(meja.x, 3, meja.z - 7);
    poseTelefon(akar, 0.1);
    expect(pegangTelefon()).toBe(false);

    panel(true);
    for (let i = 0; i < 10; i++) poseTelefon(akar, 0.1);
    expect(telefon.t).toBe(1);
    kameraTelefon(kamera, 1);
    // Kamera di hadapan kurier, di dalam gudang, dan telefonnya di dalam pandangan.
    const jauh = Math.hypot(kamera.position.x - s.pos.x, kamera.position.z - s.pos.z);
    expect(jauh).toBeGreaterThan(1.5);
    expect(jauh).toBeLessThan(3);
    expect(kamera.position.z).toBeGreaterThan(s.pos.z);
    kamera.updateMatrixWorld();
    const skrin = telefon.pos.clone().project(kamera);
    expect(Math.abs(skrin.x)).toBeLessThan(1);
    expect(Math.abs(skrin.y)).toBeLessThan(1);
    expect(skrin.z).toBeLessThan(1);
    pulihKameraTelefon(kamera);
    expect(kamera.fov).toBe(50);

    panel(false);
    for (let i = 0; i < 10; i++) poseTelefon(akar, 0.1);
    expect(pegangTelefon()).toBe(false);
    kameraTelefon(kamera, 1);
    pulihKameraTelefon(kamera);
  });

  it("aplikasi telefon di mana-mana juga mengeluarkan telefon, dan menyimpannya semula", () => {
    telefonBuka.bil = 1;
    poseTelefon(kurier(), 1);
    expect(pegangTelefon()).toBe(true);
    telefonBuka.bil = 0;
    poseTelefon(kurier(), 1);
    expect(pegangTelefon()).toBe(false);
  });

  it("tangan kanan sahaja memegang telefon", () => {
    const akar = kurier();
    panel(true);
    for (let i = 0; i < 10; i++) poseTelefon(akar, 0.1);
    akar.updateWorldMatrix(true, true);
    const jarak = (sisi: number) =>
      akar.getObjectByName(`wrist${sisi}`)?.getWorldPosition(new Vector3()).distanceTo(telefon.pos);
    expect(jarak(-1)).toBeLessThan(0.15);
    expect(jarak(1)).toBeGreaterThan(0.3);
  });

  it("tidak diangkat semasa memegang parsel; serta-merta apabila pergerakan dikurangkan", () => {
    panel(true, ["p1"]);
    poseTelefon(kurier(), 0.5);
    expect(pegangTelefon()).toBe(false);
    const { settings } = useGameStateStore.getState();
    useGameStateStore.setState({ settings: { ...settings, reducedMotion: true } });
    panel(true);
    poseTelefon(kurier(), 0.016);
    expect(telefon.t).toBe(1);
    useGameStateStore.setState({ settings });
  });

  it("peta dibuka tanpa telefon di tangan, sama ada berjalan atau menunggang", () => {
    setMapOpen(true);
    for (const onFoot of [true, false]) {
      s.onFoot = onFoot;
      poseTelefon(kurier(), 0.5);
      expect(pegangTelefon()).toBe(false);
    }
    setMapOpen(false);
  });

  it("kurier menghadap meja, termasuk apabila berdiri tepat di atas titiknya", () => {
    expect(arahMeja()).toBeCloseTo(0);
    s.pos.set(meja.x, 0, meja.z + 1.2);
    expect(arahMeja()).toBe(0);
  });
});

describe("foto bukti serahan", () => {
  const penerima = () => new Vector3(s.pos.x, 0, s.pos.z - 0.9);
  const asalKamera = () => {
    const kamera = new PerspectiveCamera(50, 16 / 9);
    kamera.position.set(s.pos.x + 4, 3.6, s.pos.z + 6);
    kamera.lookAt(penerima());
    return kamera;
  };

  it("kamera ke mata kurier dan menghadap penerima, kemudian dilepaskan", () => {
    bidikFoto("p1");
    let kamera = asalKamera();
    for (let i = 0; i < 5; i++) {
      kamera = asalKamera();
      kameraFoto(kamera, document.createElement("canvas"), penerima(), 0.1);
    }
    expect(Math.hypot(kamera.position.x - s.pos.x, kamera.position.z - s.pos.z)).toBeLessThan(0.1);
    kamera.updateMatrixWorld();
    const muka = penerima().setY(1.6).project(kamera);
    expect(Math.abs(muka.y)).toBeLessThan(1);
    const parsel = penerima().setY(1).project(kamera);
    expect(Math.abs(parsel.y)).toBeLessThan(1);

    for (let i = 0; i < 12; i++) kameraFoto(asalKamera(), document.createElement("canvas"), penerima(), 0.1);
    kamera = asalKamera();
    kameraFoto(kamera, document.createElement("canvas"), penerima(), 0.1);
    expect(kamera.position.x).toBeCloseTo(s.pos.x + 4);
  });

  it("serahan yang dibatalkan dan dibuka semula boleh difoto sekali lagi", () => {
    bidikFoto("p1");
    for (let i = 0; i < 17; i++) kameraFoto(asalKamera(), document.createElement("canvas"), penerima(), 0.1);
    // Gambar pertama siap; kamera serahan masih aktif semasa panel dibuka semula.
    useFoto.setState({ membidik: false, gambar: "data:," });
    kameraFoto(asalKamera(), document.createElement("canvas"), penerima(), 0.1);
    bidikFoto("p1");
    let kamera = asalKamera();
    for (let i = 0; i < 5; i++) {
      kamera = asalKamera();
      kameraFoto(kamera, document.createElement("canvas"), penerima(), 0.1);
    }
    expect(Math.hypot(kamera.position.x - s.pos.x, kamera.position.z - s.pos.z)).toBeLessThan(0.1);
  });

  it("menyerahkan parsel serta-merta membatalkan foto", () => {
    bidikFoto("p1");
    hentiFoto();
    expect(useFoto.getState()).toMatchObject({ kunci: null, membidik: false, gambar: null });
    lupakanFoto();
    const kamera = asalKamera();
    kameraFoto(kamera, document.createElement("canvas"), penerima(), 0.1);
    expect(kamera.position.x).toBeCloseTo(s.pos.x + 4);
  });
});
