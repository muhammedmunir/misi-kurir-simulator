import { bukaBantuan, masalahKenderaan } from "@/bengkel/bantuan";
import { cubaTopi } from "@/bengkel/cuba-topi";
import { langkahTunda, tempatDiangkut, tempatLori, tunda, useTunda } from "@/bengkel/tunda";
import { isBulk } from "@/delivery/bulk";
import { inHand } from "@/delivery/carry";
import { zoneById } from "@/lib/delivery-system";
import { isProfileOpen } from "@/lib/profile-panel";
import { useTempat } from "@/malam/tempat";
import { useDeliveryStore } from "@/store/delivery";
/**
 * Bingkai pemain: satu langkah `useFrame` (Pelan 039).
 *
 * Modul ini memiliki susunan penuh satu bingkai: semasa peralihan, panel
 * terbuka, berjalan kaki, memandu, dan akhirnya mesh motor. Komponen React hanya
 * memiliki rujukan mesh dan menghantar `refs` ke sini, supaya `PlayerController`
 * kekal sebagai penyambung sahaja.
 */
import { useGameStateStore } from "@/store/gamestate";
import { useModFoto } from "@/store/mod-foto";
import { pusingan, usePentas } from "@/store/pentas";
import { isCarLike, modelOf } from "@/vehicles/catalog";
import { advanceCharging, useCharging } from "@/vehicles/charge-session";
import { useFuelStation } from "@/vehicles/fuel-stations";
import { MathUtils, type Object3D } from "three";
import { advanceBicycle, bicycleSetFor } from "../bicycle-motion";
import { sackSize } from "../parcel-pose";
import { rideFit } from "../ride-fit";
import { RIDER_STEER_ANGLE } from "../rider-ik";
import { setScooterRidden } from "../scooter-ride";
import { surfaceLift } from "../surface-lift";
import { angleDelta } from "../world-collision";
import { aksi, stepAksiStesen } from "./aksi-stesen";
import { dalamGudang } from "./colliders";
import { MINI_SEAT_DROP, MOTOR_Y, QUATERNIUS_RIDER_OFFSET, RIDER_OFFSET, SEAT_TOP } from "./constants";
import { dekatKenderaan } from "./dekat-kenderaan";
import { stepFoot } from "./foot";
import { type PlayerInput, clearSprintInput, freezeInput, readInput } from "./input";
import { inputKeKenderaan } from "./ke-kenderaan";
import { stepJatuh } from "./langgar";
import { jenisDiTangan, parselDiTangan, pusingKe, stepMuatan } from "./muatan";
import { playerMutable, stopped } from "./state";
import { arahMeja, telefon } from "./telefon";
import { condongTolak, stepTolak } from "./tolak";
import { finishMotorTransition, kemajuanAngkat, stepTransition, toggleMotor } from "./transition";
import { stepVehicle } from "./vehicle";
import { parkActiveAtWarehouse } from "./world-state";

/** Rujukan mesh yang dimiliki komponen React; `null` sebelum mesh dipasang. */
interface PlayerRefs {
  /** Akar kurier berjalan kaki. */
  player: Object3D | null;
  /** Kumpulan motor, rakan kepada akar kurier dan diletak dalam ruang dunia. */
  motor: Object3D | null;
  /** Kumpulan penunggang, anak kepada kumpulan motor. */
  rider: Object3D | null;
  /** Genggaman parsel di tangan kurier. */
  parcel: Object3D | null;
  /** Kotak bertindan 1–3 barang. */
  boxes: (Object3D | null)[];
  bulk: Object3D | null;
  /** Guni untuk ≥ 4 barang. */
  sack: Object3D | null;
  beg?: Object3D | null;
}

/** Konteks satu bingkai: rujukan mesh dan pilihan kenderaan. */
interface PlayerFrameContext {
  refs: PlayerRefs;
  /** Kenderaan aktif ialah basikal permulaan. */
  bicycle: boolean;
  /** Set watak Mini: basikal Mini (geometri sendiri, 041d) dan paras duduk yang sepadan. */
  mini: boolean;
  /** Offset duduk semasa, sudah dikira untuk motor atau basikal. */
  riderOffset: [number, number, number];
}

/**
 * Offset duduk semasa; sama untuk semua set watak, lebih rendah untuk basikal.
 *
 * Mini (kadar GLB asal Kenney, kaki lebih pendek) duduk lebih rendah pada pelana
 * supaya kaki sampai ke picak dalam jangkauan IK (Pelan 041b C); `poseRider`
 * menurunkan paras duduk Mini mengikut nilai ini. Basikal Mini (geometri sendiri
 * sejak Pelan 041d): paras duduknya ialah pelana Mini yang rendah, jadi penurunan
 * `MINI_SEAT_DROP` tidak digunakan lagi untuk basikal — kayuhan penuh dengan kaki
 * Mini.
 */
export function riderOffsetFor(quaternius: boolean, bicycle: boolean, mini = false): [number, number, number] {
  const motorOffset = quaternius ? QUATERNIUS_RIDER_OFFSET : RIDER_OFFSET;
  if (!bicycle) return mini ? [motorOffset[0], motorOffset[1] - MINI_SEAT_DROP, motorOffset[2]] : motorOffset;
  const seat = bicycleSetFor(mini).seat;
  return [0, motorOffset[1] + seat.y - SEAT_TOP, motorOffset[2] + seat.z + 0.04];
}

/** Paras duduk semasa mengikut set watak: pelana (Mini: basikal kecil sudah berskala). */
export function seatYFor(bicycle: boolean, mini = false): number {
  if (rideFit.current?.seat) return rideFit.current.seat.y;
  if (!bicycle) return mini ? SEAT_TOP - MINI_SEAT_DROP : SEAT_TOP;
  return bicycleSetFor(mini).seat.y;
}

/**
 * Semasa serah terima kurier menghadap penerima; panel profil dan tab tersembunyi
 * dikecualikan supaya kurier tidak berpaling di latar belakang atau semasa melaraskan tetapan.
 */
function facingOf(handover: unknown, handoverPreview: unknown): boolean {
  return !document.hidden && (!!handover || !!handoverPreview);
}

/**
 * Substep maksimum (s) untuk satu langkah fizik.
 *
 * `delta` dari `useFrame` tidak boleh digunakan terus: pada mesin perlahan
 * (diukur 1–4 FPS dalam Chromium headless) satu bingkai boleh bermasa 250 ms–1 s,
 * dan klim `Math.min(delta, 0.05)` akan mengundur jam simulasi ~6× — peralihan naik
 * motor 1.97 s masa permainan menjadi ~12 s masa nyata. Dengan substep, setiap
 * langkah fizik kekal ≤ `MAX_SUBSTEP` dan jumlah masa simulasi sama dengan masa
 * nyata apa pun kadar frame-nya (Pelan 041b E).
 */
const MAX_SUBSTEP = 0.05;

/**
 * Jumlah masa simulasi maksimum untuk satu bingkai: 0.25 s = 5 substep × 0.05 s.
 *
 * Had ini sengaja KETAT, bukan longgar: pada mesin perlahan (1–4 FPS dalam
 * Chromium headless) delta satu bingkai boleh mencecah saat, dan jika seluruhnya
 * disimulasikan, kerja substep itu sendiri melambatkan bingkai seterusnya →
 * delta lebih besar → spiral kelambatan. Dengan klim 0.25 s, masa simulasi per
 * bingkai sentiasa ≤ 5 langkah fizik; pada FPS rendah masa permainan berjalan
 * lebih perlahan daripada masa nyata (jangka masa peralihan memanjang) tetapi
 * fizik kekal stabil. Tab yang dibuka semula selepas lama tidak mensimulasikan
 * seluruh masa tertunggal dalam satu panggilan.
 */
const MAX_FRAME_SIM_S = 0.25;

/** Sudut kenderaan terbaring (rad); kotak barang dan hendal masih di atas jalan. */
const SUDUT_REBAH = 1.2;

/** Condong kenderaan akibat hentaman: terbaring semasa jatuh, ditegakkan apabila kurier sampai, dan bergegar. */
function condongHentaman(dt: number): number {
  const s = playerMutable;
  const naik = s.transition?.kind === "mounting" ? s.transition : null;
  if (naik && s.rebah) {
    // Berat pada mulanya, kemudian laju, dan perlahan semula apabila hampir tegak.
    const k = kemajuanAngkat();
    s.rebah = Math.sign(s.rebah) * Math.min(Math.abs(s.rebah), 1 - k * k * (3 - 2 * k));
  } else s.rebah = MathUtils.damp(s.rebah, s.jatuh?.sisi ?? 0, s.jatuh ? 8 : 5.5, dt);
  if (Math.abs(s.rebah) < 1e-3) s.rebah = 0;
  let gegar = 0;
  const g = s.goyang;
  if (g) {
    g.t += dt;
    const berat = isCarLike(modelOf(useGameStateStore.getState().activeVehicleId)?.kind) ? 0.045 : 0.17;
    if (!s.onFoot) gegar = g.sisi * g.kuat * berat * Math.exp(-3.4 * g.t) * Math.sin(13 * g.t);
    if (g.t > 1.6) s.goyang = null;
  }
  // Putaran z positif menjatuhkan bahagian atas ke kanan.
  return -s.rebah * SUDUT_REBAH - gegar;
}

/** Kenderaan rosak yang sudah berhenti: kurier turun sendiri, kemudian panel bantuan dibuka. */
const CUBA_TURUN_MS = 5000;
let cubaTurun = Number.NEGATIVE_INFINITY;
function turunJikaRosak(): void {
  const s = playerMutable;
  if (s.transition || s.jatuh || Math.abs(s.motor.speed) > 0.3 || masalahKenderaan() !== "rosak") return;
  // Panel yang ditutup tidak dibuka semula serta-merta apabila tiada ruang untuk turun.
  const kini = performance.now();
  if (kini - cubaTurun < CUBA_TURUN_MS) return;
  cubaTurun = kini;
  toggleMotor();
  s.mintaBantuan = true;
}

/**
 * Satu langkah fizik: peralihan, panel terbuka, berjalan kaki atau memandu.
 *
 * Mengembalikan `false` apabila gelung substep perlu berhenti serta-merta
 * (peralihan baru tamat, panel profil dibuka semasa langkah).
 */
function stepSimulation(dt: number, ctx: PlayerFrameContext, input: PlayerInput): boolean {
  const { refs, bicycle, riderOffset } = ctx;
  const { player: group, motor: motorGroup, rider: riderGroup } = refs;
  if (!group) return false;
  const s = playerMutable;
  const hentaman = condongHentaman(dt);

  if (s.transition) {
    const { approaching, progress } = stepTransition(dt);
    group.position.copy(s.transitionPosition);
    group.rotation.set(0, s.transitionHeading, 0);
    group.visible = approaching;
    if (refs.parcel) refs.parcel.visible = false;
    if (motorGroup) {
      motorGroup.position.set(s.motor.x, MOTOR_Y, s.motor.z);
      motorGroup.rotation.set(0, s.motor.heading, hentaman);
      if (riderGroup) {
        riderGroup.visible = !approaching;
        const local = riderGroup.position.copy(s.transitionPosition);
        motorGroup.worldToLocal(local);
        local.y += riderOffset[1] * s.seatBlend;
        local.z += riderOffset[2] * s.seatBlend;
        riderGroup.rotation.y = s.transitionHeading - s.motor.heading;
      }
    }
    if (progress === 1) {
      finishMotorTransition();
      group.visible = s.onFoot;
      if (riderGroup) riderGroup.visible = !s.onFoot;
      return false;
    }
    return true;
  }
  if (riderGroup) {
    riderGroup.position.set(...riderOffset);
    riderGroup.rotation.y = 0;
  }

  if (s.jatuh) {
    // Klip jatuh rebah ke belakang, jadi badan membelakangi arah ia tercampak.
    const { ke, dari } = s.jatuh;
    const berdiri = stepJatuh(dt);
    group.position.copy(s.pos);
    group.rotation.set(0, Math.atan2(dari.x - ke.x, dari.z - ke.z), 0);
    group.visible = true;
    if (riderGroup) riderGroup.visible = false;
    if (motorGroup) {
      motorGroup.position.set(s.motor.x, MOTOR_Y, s.motor.z);
      motorGroup.rotation.set(0, s.motor.heading, hentaman);
    }
    if (!berdiri) return true;
    // Bangun, kemudian terus kembali ke kenderaan.
    s.viewYaw = s.motor.heading;
    toggleMotor();
    return false;
  }

  if (s.mintaBantuan) {
    s.mintaBantuan = false;
    bukaBantuan();
  }

  // Panel profil terbuka: hentikan input dan pergerakan.
  const beraksi = stepAksiStesen(dt, group.rotation.y);
  if (isProfileOpen() || useFuelStation.getState().station || useCharging.getState().station) {
    freezeInput();
    s.vel = stopped;
    s.footSpeed = 0;
    s.motor.speed = 0;
    s.motorSteer = 0;
    s.motorLean = 0;
    s.lastThrottle = 0;
    group.position.copy(beraksi ? aksi.pos : s.pos);
    if (beraksi) {
      s.footSpeed = aksi.laju;
      group.rotation.y = pusingKe(group.rotation.y, aksi.arah, dt);
      // Mencuba topi: kurier menghadap jalan, tempat kamera berada.
    } else if (["gunting", "butik"].includes(useTempat.getState().buka?.jenis ?? ""))
      group.rotation.y = pusingKe(group.rotation.y, Math.PI + pusingan.sasar, dt);
    else if (useModFoto.getState().hadap && s.onFoot)
      group.rotation.y = pusingKe(group.rotation.y, s.viewYaw + Math.PI, dt);
    else if (cubaTopi.gaya !== null) group.rotation.y = pusingKe(group.rotation.y, 0, dt);
    else if (usePentas.getState().aktif) group.rotation.y = pusingKe(group.rotation.y, pusingan.sasar, dt);
    group.visible = s.onFoot;
    // Pentas menu memindahkan kurier dan kenderaan sementara simulasi beku.
    if (motorGroup) {
      motorGroup.position.set(s.motor.x, MOTOR_Y, s.motor.z);
      motorGroup.rotation.set(0, s.motor.heading, 0);
    }
    if (riderGroup) riderGroup.visible = !s.onFoot;
    return false;
  }

  // ── ON FOOT ───────────────────────────────────────────────
  if (s.onFoot) {
    // Menjauh dari kenderaan: stesen cas ditawarkan semula apabila pemain kembali.
    if (useCharging.getState().ditolak && !dekatKenderaan()) useCharging.setState({ ditolak: null });
    const { session, handoverPreview } = useDeliveryStore.getState();
    const held = inHand(session).length;
    const hadap = stepMuatan(dt);
    // Pelan 042: kotak pukal di tangan = berat, jalan perlahan tanpa lari.
    const heavy = session.cargo.some((p) => p.id === session.carry?.[0] && isBulk(p));
    const paused = hadap !== null || session.panelOpen || !!session.handover || !!handoverPreview || document.hidden;
    if (paused) clearSprintInput();
    const facing = facingOf(session.handover, handoverPreview);
    const langkah = s.footSpeed;
    // Kurier yang rapat ke dinding berundur sedikit supaya penghuni ada ruang berdiri di hadapan pintu.
    const pintu = facing && zoneById((session.handover ?? handoverPreview?.handover)?.zoneId ?? "")?.position.z;
    if (typeof pintu === "number" && s.pos.z < pintu - 0.38)
      s.pos.z += (pintu - 0.38 - s.pos.z) * (1 - Math.exp(-8 * dt));
    const arahTolak = stepTolak(input, paused, dt);
    const { angle } =
      arahTolak === null
        ? stepFoot(input.forward, input.right, input.sprint, held, paused, facing, dt, heavy)
        : { angle: null };
    if (arahTolak !== null && bicycle)
      s.bicycleWheel = advanceBicycle(
        s.bicycleWheel,
        s.bicycleCrank,
        s.motor.speed * dt,
        rideFit.current?.bicycle ?? bicycleSetFor(ctx.mini),
      ).wheel;

    group.position.copy(s.pos);

    if (arahTolak !== null) {
      group.rotation.y = pusingKe(group.rotation.y, arahTolak, dt);
    } else if (hadap !== null) {
      // Melangkah ke peti kenderaan: laju dan arah milik gerakan itu, bukan input pemain.
      s.footSpeed = langkah;
      group.rotation.y = pusingKe(group.rotation.y, hadap, dt);
    } else if (session.panelOpen && !held) {
      group.rotation.y = pusingKe(group.rotation.y, arahMeja(), dt);
    } else if (angle !== null) {
      // Face movement
      const curRot = group.rotation.y;
      group.rotation.y = curRot + angleDelta(angle, curRot) * (1 - Math.exp(-18 * dt));
    }
    group.rotation.z = 0;
    telefon.arah = group.rotation.y;

    // Semasa serah terima kurier menghadap penerima (rumah di −z dari pintu).
    if (facing) {
      const cur = group.rotation.y;
      group.rotation.y = cur + angleDelta(Math.PI, cur) * Math.min(1, 8 * dt);
    }

    // Barang di tangan: 1–3 kotak bertindan, ≥ 4 dalam guni.
    const shown = parselDiTangan();
    const kind = jenisDiTangan();
    refs.boxes.forEach((b, i) => {
      if (b) b.visible = !heavy && (kind === "box" || kind === "stack") && i < shown;
    });
    if (refs.bulk) refs.bulk.visible = heavy;
    if (refs.beg) refs.beg.visible = kind === "beg";
    if (refs.sack) {
      refs.sack.visible = kind === "sack" && !heavy;
      if (refs.sack.visible) {
        const { width, height, depth } = sackSize(shown);
        refs.sack.scale.set(width, height, depth);
      }
    }
    group.visible = true;
    if (riderGroup) riderGroup.visible = false;

    // ── ON MOTOR ──────────────────────────────────────────────
  } else {
    const { metres } = stepVehicle(input, bicycle, dt);
    if (bicycle) {
      // Putaran roda dan engkol disimpan dalam keadaan pemain (`bicycleWheel` /
      // `bicycleCrank`): pose IK membaca crank yang sama pada bingkai yang sama,
      // dan API dev `pedalGap()` (041d) membacanya terus dari sini.
      const { wheel, crank } = advanceBicycle(
        s.bicycleWheel,
        s.bicycleCrank,
        Math.sign(s.motor.speed) * metres,
        rideFit.current?.bicycle ?? bicycleSetFor(ctx.mini),
      );
      s.bicycleWheel = wheel;
      s.bicycleCrank = crank;
    }

    // Penunggang ialah anak kumpulan motor (condong bersama); kurier berjalan disorok.
    group.visible = false;
    if (riderGroup) riderGroup.visible = true;
    turunJikaRosak();
  }

  // ── Motor mesh: sibling of the player group, placed in world space ──
  if (motorGroup) {
    motorGroup.position.set(s.motor.x, MOTOR_Y, s.motor.z);
    motorGroup.rotation.set(0, s.motor.heading, (s.onFoot ? condongTolak() : s.motorLean) + hentaman);
    setScooterRidden(!s.onFoot);
    const steering = motorGroup.getObjectByName(bicycle ? "bicycle-steering" : "scooter-steering");
    if (bicycle) {
      const { bicycleWheel: wheel, bicycleCrank: crank } = s;
      for (const name of ["bicycle-rear-wheel", "bicycle-front-wheel", "bicycle-crank"]) {
        const part = motorGroup.getObjectByName(name);
        if (part) part.rotation.x = name === "bicycle-crank" ? crank : wheel;
      }
    }
    if (steering) steering.rotation.y = s.onFoot && !s.tolak ? 0 : -s.motorSteer * RIDER_STEER_ANGLE;
  }
  return true;
}

/** Kenderaan rosak di atas lori Raju; kurier menumpang di dalam kabin. */
function bingkaiTunda({ player, motor, rider }: PlayerRefs, dt: number): boolean {
  langkahTunda(dt);
  const { jalur } = useTunda.getState();
  if (!jalur) return false;
  freezeInput();
  if (player) player.visible = false;
  if (rider) rider.visible = false;
  if (motor && tunda.sedia) {
    const lori = tempatLori(jalur);
    const { y, z } = tempatDiangkut(modelOf(useGameStateStore.getState().activeVehicleId)?.kind ?? "motor");
    motor.position.set(
      lori.x + Math.sin(jalur.heading) * z,
      MOTOR_Y + y + surfaceLift(lori.x, lori.z),
      lori.z + Math.cos(jalur.heading) * z,
    );
    motor.rotation.set(0, jalur.heading, 0);
  }
  return true;
}

/** Satu langkah bingkai pemain; `delta` dari `useFrame`, belum diklimkan. */
export function stepPlayerFrame(delta: number, ctx: PlayerFrameContext): void {
  const { refs } = ctx;
  const { player: group } = refs;
  const { activeVehicleId } = useGameStateStore.getState();
  if (activeVehicleId && !playerMutable.transition && !playerMutable.jatuh && dalamGudang(playerMutable.motor))
    parkActiveAtWarehouse(activeVehicleId);
  if (!group) return;
  if (bingkaiTunda(refs, Math.min(delta, MAX_FRAME_SIM_S))) return;
  if (!document.hidden) advanceCharging(delta);
  const s = playerMutable;
  const remaining = Math.min(Math.max(delta, 0), MAX_FRAME_SIM_S);
  const steps = Math.max(1, Math.ceil(remaining / MAX_SUBSTEP));
  const dt = remaining / steps;

  // ── Sync player position to delivery system ───────────────
  useDeliveryStore.getState().setPlayerPosition({ x: s.pos.x, z: s.pos.z });

  // Input dibaca sekali per bingkai: kekunci tidak berubah antara substep.
  const input = inputKeKenderaan(readInput(), remaining);

  // Setiap substep berjalan sehingga jumlah masa simulasi sama dengan `delta`,
  // supaya masa permainan kekal sama dengan masa nyata pada apa pun kadar frame.
  let metres = 0;
  const onFoot = s.onFoot;
  for (let i = 0; i < steps; i++) {
    const { x, z } = s.pos;
    if (!stepSimulation(dt, ctx, input)) break;
    if (!s.transition && onFoot === s.onFoot) metres += Math.hypot(s.pos.x - x, s.pos.z - z);
  }
  if (metres > 0.0001)
    useGameStateStore.setState(({ career, activeVehicleId }) => {
      const key = onFoot ? "foot" : activeVehicleId;
      if (!key) return {};
      return { career: { ...career, distance: { ...career.distance, [key]: (career.distance?.[key] ?? 0) + metres } } };
    });
}
