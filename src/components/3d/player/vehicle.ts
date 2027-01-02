/**
 * Fizik kenderaan + tenaga (Pelan 039).
 *
 * `stepVehicle` menggerakkan motor mengikut `stepMotor`, menyelesaikan
 * perlanggaran dengan dunia dan trafik, mengira jarak yang diukur untuk
 * tenaga, dan memaklumkan notis langgar. Notis tenaga rendah diproses oleh
 * `flushVehicleDistance` (dipanggil daripada stor, bukan di sini).
 */
import { beritahuHaus, masalahKenderaan } from "@/bengkel/bantuan";
import { faktorServis } from "@/bengkel/naik-taraf";
import { diketepikan, kenderaanAsal } from "@/cabaran/asal";
import { pendekBergaya } from "@/cabaran/pendek";
import { langkahGaya, lupakanGerak } from "@/gaya/gaya";
import { berhentiSelepasLanggar, liveTrafficRects } from "@/lib/npc-traffic";
import { useOnlineWorld } from "@/lib/online-world";
import { tujuPandu } from "@/navigation/tuju-pandu";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { type CarBody, carBody, resolveCar } from "@/vehicles/car";
import { isCarLike, modelOf } from "@/vehicles/catalog";
import { consumeEnergy, energySpeedFactor, lowEnergyPercent } from "@/vehicles/energy";
import { STATION_GUIDANCE_FRACTION } from "@/vehicles/fuel-stations";
import { activeVehicleOf } from "@/vehicles/garage";
import { MOTOR_PHYS, stepMotor } from "@/vehicles/motor-physics";
import { SCOOTER_BASE_ACCEL } from "@/vehicles/scooter-economy";
import { isRaining } from "@/world/daytime";
import { gelongsor, kuasaHentaman } from "@/world/hentaman";
import { livePeds } from "../live-peds";
import { MOTOR_RADIUS, type Rect } from "../world-collision";
import { bantuPandu, keadaanBantu } from "./bantu-pandu";
import { AMBANG_GUDANG, COLLIDERS } from "./colliders";
import { MOTOR_Y } from "./constants";
import type { PlayerInput } from "./input";
import { langgar } from "./langgar";
import { playerMutable } from "./state";

/** Jarak minimum (m) sebelum notis tenaga dipaparkan. */
const NOTICE_METRES = 50;

/** Notis tenaga rendah: kosongkan jarak terkumpul dan beritahu pemain. */
export function flushVehicleDistance(): void {
  const s = playerMutable;
  if (s.vehicleMetres === 0) return;
  const metres = s.vehicleMetres;
  s.vehicleMetres = 0;
  const { vehicles, activeVehicleId } = useGameStateStore.getState();
  const dari = activeVehicleOf(vehicles, activeVehicleId);
  const rendah = useGameStateStore.getState().drainActive(metres);
  if (dari && beritahuHaus(dari)) return;
  if (rendah) {
    const model = modelOf(useGameStateStore.getState().activeVehicleId);
    useDeliveryStore
      .getState()
      .notify(
        model?.energy === "petrol"
          ? "Minyak hampir habis. Isi di stesen."
          : "Bateri lemah. Cas di stesen cas atau tukar bateri",
        Date.now(),
      );
  }
}

/** Pecutan graviti (m/s²). */
const G = 9.81;
/**
 * Condong badan motor dan penunggang (rad). Sudutnya dikira daripada selekoh yang sebenarnya diambil (laju × kadar belok),
 * seperti motor sebenar: condong lebih di selekoh tajam, hampir tegak semasa menukar lorong perlahan-lahan.
 */
export function condong(kini: number, m: { speed: number; steer: number }, basikal: boolean, dt: number): number {
  const v = Math.abs(m.speed);
  const belok =
    MOTOR_PHYS.turnRate *
    Math.min(v / MOTOR_PHYS.turnFullAt, 1) *
    (1 - MOTOR_PHYS.turnHighSpeedLoss * Math.min(v / MOTOR_PHYS.maxSpeed, 1));
  const sudut = m.speed > 0.5 ? Math.atan((v * belok * m.steer) / G) * (basikal ? 0.45 : 0.72) : 0;
  return kini + (Math.max(-0.6, Math.min(0.6, sudut)) - kini) * (1 - Math.exp(-7 * dt));
}

/** Hasil satu langkah pemanduan; jenis ini tidak dieksport kerana hanya digunakan di sini. */
type VehicleResult = {
  /** Jarak yang diukur bingkai ini (m), untuk animasi roda basikal. */
  metres: number;
};

/** Kenakan satu hentaman: laju hilang mengikut arah, dan akibatnya dikira sekali bagi setiap kemalangan. */
function hentam(sasaran: "benda" | "kenderaan", tolak: { x: number; z: number }, hilang: number, dt: number) {
  const { motor } = playerMutable;
  const v = { x: Math.sin(motor.heading) * motor.speed, z: Math.cos(motor.heading) * motor.speed };
  const kmj = kuasaHentaman(v, tolak);
  const nisbah = motor.speed ? kmj / (Math.abs(motor.speed) * 3.6) : 1;
  const duaRoda = !isCarLike(modelOf(useGameStateStore.getState().activeVehicleId)?.kind);
  const tahap = langgar(sasaran, kmj, tolak.x * Math.cos(motor.heading) - tolak.z * Math.sin(motor.heading));
  // Bergesel di sisi hanya memperlahankan; hentaman terus menghentikan.
  if (tahap === "jatuh") motor.speed = 0;
  else if (tahap === "sentuh" && playerMutable.lastThrottle > 0)
    Object.assign(motor, gelongsor(motor.heading, motor.speed, tolak, playerMutable.motorSteer, dt, duaRoda));
  else motor.speed *= 1 - hilang * Math.max(0.12, nisbah);
  return tahap;
}

/** Badan basikal dan motor: 0.7 m ke hadapan dan ke belakang, tetapi hanya selebar hendal supaya ia muat di celah. */
const BADAN_DUA: CarBody = { length: 2 * MOTOR_RADIUS, width: 0.8 };

const bantuan = keadaanBantu();

/** Pejalan kaki dalam jarak ini (m) diperlahankan seperti kereta di hadapan. */
const NAMPAK_ORANG = 28;
const BAHU = 0.3;
const orangDekat = ({ x, z }: { x: number; z: number }): Rect[] =>
  livePeds.current
    .filter((p) => !p.jatuh && p.fade > 0.5 && Math.abs(p.x - x) + Math.abs(p.z - z) < NAMPAK_ORANG)
    .map((p) => ({ minX: p.x - BAHU, maxX: p.x + BAHU, minZ: p.z - BAHU, maxZ: p.z + BAHU }));

/** Satu langkah pemanduan; `dt` sudah diklimkan (maks 0.05). */
export function stepVehicle(asal: PlayerInput, bicycle: boolean, dt: number): VehicleResult {
  const s = playerMutable;
  const motor = s.motor;
  const { settings, worldMinutes, vehicles, activeVehicleId } = useGameStateStore.getState();
  const vehicle = activeVehicleOf(vehicles, activeVehicleId);
  const model = modelOf(activeVehicleId);
  const casis = isCarLike(model?.kind)
    ? model?.kind === "van" || model?.kind === "lori"
      ? model.kind
      : "kereta"
    : "motor";
  const trafik = liveTrafficRects();
  const halangan = asal.santai ? [...trafik, ...orangDekat(motor)] : [];
  const puncak = model?.topSpeed ?? MOTOR_PHYS.maxSpeed;
  const input = bantuPandu(asal, motor, puncak, casis, dt, bantuan, halangan, tujuPandu.kini);
  // Enjin yang mati tidak memecut atau mengundur; kenderaan meluncur sehingga berhenti.
  if (masalahKenderaan() === "rosak") input.forward = motor.speed > 0.5 ? Math.min(0, input.forward) : 0;
  s.lastThrottle = input.forward;
  // Kereta/van: casis berbeza (tanpa condong, belok lebih lebar) dan badan dua bulatan (Pelan 041/042).
  const carLike = isCarLike(model?.kind);
  const carBodyOf = model?.kind === "van" || model?.kind === "lori" ? carBody(model.kind) : undefined;
  const next = stepMotor(
    { speed: motor.speed, heading: motor.heading, steer: s.motorSteer, lean: s.motorLean },
    { throttle: input.forward, steer: input.right, handBrake: input.brake },
    dt,
    isRaining(settings.rainMode, worldMinutes),
    vehicle &&
      model && {
        speedFactor:
          (model.topSpeed / MOTOR_PHYS.maxSpeed) *
          energySpeedFactor(model, consumeEnergy(model, vehicle.fuel, s.vehicleMetres), vehicle.specs.fuelCapacity),
        // Lumba Risalah memakai basikal piawai, tanpa naik taraf atau kerosakan, supaya semua pemain setara.
        accelFactor: kenderaanAsal()
          ? model.accel / SCOOTER_BASE_ACCEL
          : (vehicle.specs.acceleration / SCOOTER_BASE_ACCEL) * faktorServis(vehicle.condition),
        chassis: casis,
      },
  );
  motor.speed = next.speed;
  motor.heading = next.heading;
  s.motorSteer = next.steer;
  s.motorLean = carLike ? 0 : condong(s.motorLean, next, bicycle, dt);

  // Move motor; the rider (and camera target) moves with it
  const { x: prevX, z: prevZ } = motor;
  // Jangan lepasi pusat pagar nipis dalam satu langkah pada kelajuan tinggi.
  const travel = motor.speed * dt;
  const steps = Math.max(1, Math.ceil(Math.abs(travel) / MOTOR_RADIUS));
  let tersentuh = false;
  for (let i = 0; i < steps; i++) {
    motor.x += (Math.sin(motor.heading) * travel) / steps;
    motor.z += (Math.cos(motor.heading) * travel) / steps;
    const selesai = (dari: { x: number; z: number }, kotak: Rect[]) =>
      carLike
        ? resolveCar({ ...dari, heading: motor.heading }, kotak, carBodyOf)
        : resolveCar({ ...dari, heading: motor.heading }, kotak, BADAN_DUA);
    const dunia = selesai(motor, COLLIDERS);
    // Ambang diperiksa selepas dinding, kerana menggesel bingkai pintu boleh menolak motor masuk.
    const ambang = selesai(dunia, AMBANG_GUDANG);
    const solved = { ...ambang, hit: dunia.hit || ambang.hit };
    if (solved.hit) {
      const tolak = { x: solved.x - motor.x, z: solved.z - motor.z };
      motor.x = solved.x;
      motor.z = solved.z;
      hentam("benda", tolak, 0.5, dt);
      tersentuh = true;
      break;
    }
  }
  const hitCar = resolveCar(motor, trafik, carLike ? carBodyOf : BADAN_DUA);
  if (hitCar.hit) {
    const tolak = { x: hitCar.x - motor.x, z: hitCar.z - motor.z };
    motor.x = hitCar.x;
    motor.z = hitCar.z;
    if (hentam("kenderaan", tolak, 0.8, dt) !== "sentuh") berhentiSelepasLanggar(motor);
  }
  // Terjatuh: kedudukan pemain kini milik jatuhan itu.
  if (s.jatuh) return { metres: 0 };
  s.pos.set(motor.x, MOTOR_Y, motor.z);
  // Mata gaya menjadi XP akaun solo; bilik online mengira ganjarannya sendiri, dan lumba menilai masa sahaja.
  if (tersentuh || hitCar.hit) lupakanGerak();
  else if (!useOnlineWorld.getState().active && (!kenderaanAsal() || pendekBergaya()))
    langkahGaya(
      { ...motor, separuh: carLike ? (carBodyOf ?? carBody("kereta")).width / 2 : 0.4, puncak: model?.topSpeed ?? 14 },
      trafik,
      dt,
    );

  const metres = Math.hypot(motor.x - prevX, motor.z - prevZ);
  if (!diketepikan() && !bicycle && vehicle && model && model.energy !== "manusia") {
    s.vehicleMetres += metres;
    const capacity = vehicle.specs.fuelCapacity;
    const remaining = consumeEnergy(model, vehicle.fuel, s.vehicleMetres);
    const crossed = (threshold: number) => vehicle.fuel >= threshold && remaining < threshold;
    if (
      s.vehicleMetres >= NOTICE_METRES ||
      crossed((capacity * lowEnergyPercent(model.energy)) / 100) ||
      crossed(capacity * STATION_GUIDANCE_FRACTION)
    ) {
      flushVehicleDistance();
    }
  }
  return { metres };
}
