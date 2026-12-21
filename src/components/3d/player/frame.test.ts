/**
 * Ujian unit gelung substep `stepPlayerFrame` (Pelan 041b E).
 *
 * Bukti bahawa satu bingkai `useFrame` pada mesin perlahan mensimulasikan jumlah
 * masa yang sama dengan masa nyata sehingga had selamat: delta sehingga 0.25 s
 * disimulasikan sepenuhnya dalam substep 0.05 s, dan delta yang lebih panjang
 * diklimkan pada 0.25 s supaya satu bingkai tidak boleh mensimulasikan masa
 * jauh lebih panjang daripada masa nyatanya (elak spiral kelambatan pada mesin
 * perlahan: kerja substep menambah masa bingkai → delta seterusnya lebih besar).
 */
import { createPacket } from "@/delivery/packet";
import { useDeliveryStore } from "@/store/delivery";
import type { Packet } from "@/types/game";
import { Group, Vector3 } from "three";
import { beforeEach, describe, expect, it } from "vitest";
import { MOTOR_TRANSITION_S } from "../motor-transition";
import { RIDER_OFFSET } from "./constants";
import { stepPlayerFrame } from "./frame";
import { playerMutable } from "./state";

function bulkPacket(id: string): Packet {
  return {
    ...createPacket({
      id,
      trackingNumber: `MSK-${id}`,
      senderAddress: "Gudang",
      receiverName: "Premis",
      receiverAddress: "Pusat Industri Timur",
      areaCode: "industri",
      weight: 30,
      volume: 80,
      now: 0,
    }),
    status: "out_for_delivery",
    bulk: true,
  };
}

function normalPacket(id: string): Packet {
  return {
    ...createPacket({
      id,
      trackingNumber: `MSK-${id}`,
      senderAddress: "Gudang",
      receiverName: "Siti",
      receiverAddress: "Rumah",
      areaCode: "perumahan",
      weight: 1,
      volume: 3,
      now: 0,
    }),
    status: "out_for_delivery",
  };
}

/** Konteks minimum: hanya akar kurier diperlukan oleh `stepPlayerFrame`. */
function ctx() {
  return {
    refs: {
      player: new Group(),
      motor: null,
      rider: null,
      parcel: null,
      boxes: [],
      bulk: null,
      sack: null,
    },
    bicycle: false,
    mini: false,
    riderOffset: RIDER_OFFSET,
  };
}

/** Permutasi keadaan pemain supaya setiap ujian bermula bersih. */
function resetPlayer() {
  const s = playerMutable;
  s.transition = null;
  s.onFoot = true;
  s.pos.set(0, 0, 0);
  s.vel = { x: 0, z: 0 };
  s.transitionPosition.set(0, 0, 0);
  s.seatBlend = 0;
  s.transitionHeading = 0;
  s.bicycleWheel = 0;
  s.bicycleCrank = 0;
  s.motor.speed = 0;
}

/** Peralihan naik dengan masa menyusul 0 supaya `elapsed` terus ke permulaan duduk. */
function startMount(approachTime = 0) {
  const s = playerMutable;
  s.onFoot = false;
  s.pos.set(2, 0, 2);
  s.transition = {
    kind: "mounting",
    elapsed: 0,
    start: new Vector3(0, 0, 0),
    side: new Vector3(1, 0, 1),
    end: new Vector3(2, 0, 2),
    approachTime,
  };
  s.transitionPosition.set(0, 0, 0);
  s.seatBlend = 0;
}

describe("stepPlayerFrame substep", () => {
  beforeEach(resetPlayer);

  it("mensimulasikan seluruh delta dalam satu bingkai sehingga had 0.25 s (tanpa klim 0.05)", () => {
    startMount();
    stepPlayerFrame(0.25, ctx());
    expect(playerMutable.transition?.elapsed).toBeCloseTo(0.25, 5);
    expect(playerMutable.transition).not.toBeNull();
  });

  it("gelung substep berhenti sebaik peralihan tamat (progress 1)", () => {
    startMount();
    stepPlayerFrame(0.25, ctx());
    expect(playerMutable.transition?.elapsed).toBeCloseTo(0.25, 5);
    stepPlayerFrame(0.25, ctx());
    expect(playerMutable.transition?.elapsed).toBeCloseTo(0.5, 5);
    stepPlayerFrame(0.25, ctx());
    expect(playerMutable.transition?.elapsed).toBeCloseTo(0.75, 5);
    for (let i = 3; i < Math.ceil(MOTOR_TRANSITION_S.mount / 0.25); i++) stepPlayerFrame(0.25, ctx());
    expect(playerMutable.transition).toBeNull();
    expect(playerMutable.seatBlend).toBe(1);
  });

  it("delta terlalu panjang diklimkan pada 0.25 s simulasi per bingkai", () => {
    // approachTime besar supaya peralihan belum tamat walaupun had penuh disimulasikan.
    startMount(60);
    stepPlayerFrame(10, ctx());
    expect(playerMutable.transition?.elapsed).toBeCloseTo(0.25, 5);
  });

  it("delta negatif atau sifar tidak mengundur jam simulasi", () => {
    startMount();
    stepPlayerFrame(0.25, ctx());
    stepPlayerFrame(-1, ctx());
    stepPlayerFrame(0, ctx());
    expect(playerMutable.transition?.elapsed).toBeCloseTo(0.25, 5);
  });

  it("peralihan tamat tepat pada had durasi (beberapa bingkai)", () => {
    startMount();
    const frames = Math.ceil(MOTOR_TRANSITION_S.mount / 0.25);
    for (let i = 0; i < frames; i++) stepPlayerFrame(0.25, ctx());
    expect(playerMutable.transition).toBeNull();
  });
});

describe("kotak pukal di tangan (Pelan 042 D.5)", () => {
  beforeEach(() => {
    resetPlayer();
    useDeliveryStore.setState({
      session: { ...useDeliveryStore.getState().session, phase: "delivering", cargo: [], carry: [] },
    });
  });

  function walkFrame(boxes: (Group | null)[], bulk = new Group()) {
    stepPlayerFrame(0.016, { ...ctx(), refs: { ...ctx().refs, boxes, bulk } });
    return bulk;
  }

  it("kotak pukal menggunakan mesh sendiri dan menyembunyikan kotak kecil", () => {
    const boxes = [new Group(), new Group(), new Group()];
    useDeliveryStore.setState(({ session }) => ({
      session: { ...session, cargo: [bulkPacket("kotak-1")], carry: ["kotak-1"] },
    }));
    const bulk = walkFrame(boxes);
    expect(bulk.visible).toBe(true);
    expect(bulk.scale.toArray()).toEqual([1, 1, 1]);
    expect(boxes.every((box) => !box.visible)).toBe(true);
  });

  it("parsel biasa di tangan kekal kotak kecil (skala 1)", () => {
    const box = new Group();
    box.scale.set(1, 1, 1);
    useDeliveryStore.setState(({ session }) => ({
      session: { ...session, cargo: [normalPacket("paket-1")], carry: ["paket-1"] },
    }));
    walkFrame([box, new Group(), new Group()]);
    expect(box.visible).toBe(true);
    expect(box.scale.x).toBe(1);
  });

  it("tiada guni walaupun kotak pukal di tangan", () => {
    const sack = new Group();
    useDeliveryStore.setState(({ session }) => ({
      session: { ...session, cargo: [bulkPacket("kotak-1")], carry: ["kotak-1"] },
    }));
    stepPlayerFrame(0.016, { ...ctx(), refs: { ...ctx().refs, sack } });
    expect(sack.visible).toBe(false);
  });
});
