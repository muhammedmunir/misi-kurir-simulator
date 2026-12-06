/** API ujian dev untuk E2E Playwright. Hanya wujud dalam `vite dev`. */
import {
  finishMotorTransition,
  getWorldState,
  playerState,
  readActionButton,
  restoreWorld,
} from "@/components/3d/PlayerController";
import { type CharacterSet, isCharacterSet, useCharacterSet } from "@/components/3d/character-style";
import type { CustomerMood } from "@/delivery/customer";
import { createPacket } from "@/delivery/packet";
import { useDeliveryStore } from "@/store/delivery";
import { useSceneStore } from "@/store/game";
import { useGameStateStore } from "@/store/gamestate";
import type { ManifestSummary } from "@/types/delivery";
import { SCOOTER_ID, modelOf } from "@/vehicles/catalog";
import { FUEL_STATIONS } from "@/vehicles/fuel-stations";
import { activeVehicleOf } from "@/vehicles/garage";
import { upgradeLevel } from "@/vehicles/scooter-economy";
import { type CameraSample, readCameraSamples, readMiniParcelGrip, readRenderInfo } from "./render-info";

export type { ManifestSummary } from "@/types/delivery";

export interface MksState {
  scene: string;
  phase: string;
  money: number | null;
  onFoot: boolean;
  motorTransition: ReturnType<typeof playerState.motorTransition>;
  motor: ReturnType<typeof getWorldState>["motor"];
  motorSpeed: number;
  scooter: { fuel: number; cargoLevel: number } | null;
  activeVehicleId: string;
  vehicle: { id: string; fuel: number; fuelCapacity: number; energy: string } | null;
  ownedVehicleIds: string[];
  visualPos: { x: number; y: number; z: number };
  seatBlend: number;
  nearbyZoneId: string | null;
  actionLabel: string;
  cargo: { id: string; status: string; target: string; cod: number }[];
  summary: ManifestSummary | null;
  /** Kedudukan watak (atau motor semasa memandu); y = 0 bermaksud di atas tanah. */
  pos: { x: number; y: number; z: number };
  /** Arah pandangan kamera (heading; hadapan = (sin h, cos h)). */
  heading: number;
  /** Id paket di tangan kurier. */
  carry: string[];
}

export interface MksTestApi {
  state(): MksState;
  finishMotorTransition(): void;
  setCharacterSet(id: CharacterSet): void;
  setNextCustomer(mood: CustomerMood): void;
  /** Papar notis serahan (✅) tanpa notis interaksi, untuk menguji pertindihan dengan notis simpanan. */
  showCompleteMessage(message: string): void;
  previewHandover(zoneId: string): void;
  goTo(zoneId: string): void;
  /** Berdiri di sebelah motor (motor tidak bergerak). */
  goToMotor(): void;
  prepareScooterRide(): void;
  prepareWorkshopCargo(): void;
  prepareBicycleCargo(): void;
  setMoney(amount: number): void;
  setActiveFuel(amount: number): void;
  prepareVehicleRoute(route: "jalan" | "pam"): void;
  parkAtPump(): void;
  /** Motor diparkir di kotak parkir alamat; pemain berdiri di sebelahnya (ganti pemanduan). */
  parkAt(zoneId: string): void;
  miniParcelGrip(): ReturnType<typeof readMiniParcelGrip>;
  renderInfo(): { calls: number; triangles: number } | null;
  /** Sampel kamera per frame (dev): untuk mengukur gegaran kamera. */
  cameraSamples(): CameraSample[];
  /** Tambah XP ke pemain (dev) — memicu naik level jika melebihi had. */
  addXP(amount: number): void;
}

declare global {
  interface Window {
    __mks?: MksTestApi & { store?: { getState: () => unknown } };
  }
}

export function createTestApi(): MksTestApi {
  const api: MksTestApi = {
    finishMotorTransition,
    setCharacterSet(id) {
      if (!isCharacterSet(id)) throw new Error(`Set watak tidak sah: ${id}`);
      useCharacterSet.setState({ id });
    },
    setNextCustomer(mood) {
      useDeliveryStore.setState({ nextCustomer: mood });
    },
    showCompleteMessage(message) {
      useDeliveryStore.setState(({ session }) => ({
        session: {
          ...session,
          completeMessage: message,
          completeMessageTime: Date.now(),
          interactionMessage: null,
          interactionMessageTime: null,
        },
      }));
    },
    previewHandover(zoneId) {
      const { zones, nextCustomer, session } = useDeliveryStore.getState();
      const zone = zones.find((z) => z.id === zoneId && z.type === "delivery");
      if (!zone) throw new Error(`Alamat tidak wujud: ${zoneId}`);
      if (session.handover) throw new Error("Serah terima sebenar sedang berjalan");
      const packet = createPacket({
        id: "preview-handover",
        trackingNumber: "PRATONTON",
        senderAddress: "Gudang",
        receiverName: zone.name,
        receiverAddress: zone.name,
        areaCode: zone.areaCode ?? "",
        weight: 1,
        volume: 1,
        now: Date.now(),
      });
      useDeliveryStore.setState({
        handoverPreview: {
          zone,
          packet,
          handover: { zoneId, packetId: packet.id, proofTaken: false, mood: nextCustomer ?? "home" },
        },
      });
    },
    state(): MksState {
      const scene = useSceneStore.getState().currentScene;
      const session = useDeliveryStore.getState().session;
      const { player, vehicles, activeVehicleId } = useGameStateStore.getState();
      const vehicle = activeVehicleOf(vehicles, activeVehicleId);
      const model = vehicle && modelOf(vehicle.id);
      const scooter = vehicle?.id === SCOOTER_ID ? vehicle : null;
      const world = getWorldState();

      // Hitung actionLabel
      const onFoot = world.onFoot;
      const actionLabel = readActionButton().label;

      return {
        scene,
        phase: session.phase,
        money: player?.money ?? null,
        onFoot,
        motorTransition: playerState.motorTransition(),
        motor: world.motor,
        motorSpeed: playerState.getSpeed(),
        scooter: scooter ? { fuel: scooter.fuel, cargoLevel: upgradeLevel(scooter, "kapasiti") } : null,
        activeVehicleId,
        vehicle:
          vehicle && model
            ? { id: vehicle.id, fuel: vehicle.fuel, fuelCapacity: vehicle.specs.fuelCapacity, energy: model.energy }
            : null,
        ownedVehicleIds: vehicles.filter((v) => v.owned).map((v) => v.id),
        visualPos: (({ x, y, z }) => ({ x, y, z }))(playerState.getCameraPosition()),
        seatBlend: playerState.getCameraSeatBlend(),
        nearbyZoneId: session.nearbyZone?.id ?? null,
        actionLabel,
        cargo: session.cargo.map((p) => ({
          id: p.id,
          status: p.status,
          target: session.targets[p.id] ?? "",
          cod: p.paymentMethod === "cod" ? p.codAmount : 0,
        })),
        summary: session.summary ?? null,
        pos: (({ x, y, z }) => ({ x, y, z }))(playerState.getPosition()),
        heading: playerState.getHeading(),
        carry: [...(session.carry ?? [])],
      };
    },

    goTo(zoneId: string): void {
      const zones = useDeliveryStore.getState().zones;
      const zone = zones.find((z) => z.id === zoneId);
      if (!zone) {
        throw new Error(`Zon tidak wujud: ${zoneId}`);
      }
      const motor = getWorldState().motor;
      restoreWorld({ pos: zone.position, onFoot: true, motor });
    },

    goToMotor(): void {
      const { motor } = getWorldState();
      restoreWorld({ pos: { x: motor.x + 1, z: motor.z }, onFoot: true, motor });
    },

    prepareScooterRide() {
      useGameStateStore.setState(({ vehicles }) => ({
        activeVehicleId: SCOOTER_ID,
        vehicles: vehicles.map((v) => (v.id === SCOOTER_ID ? { ...v, owned: true, unlocked: true } : v)),
      }));
      const motor = { x: 2, z: -65, heading: 0 };
      restoreWorld({ pos: { x: 2, z: -67.5 }, onFoot: true, motor });
    },

    setMoney(amount) {
      if (!Number.isFinite(amount) || amount < 0) throw new Error("Baki ujian tidak sah");
      const { player } = useGameStateStore.getState();
      if (!player) throw new Error("Tiada pemain ujian");
      useGameStateStore.setState({ player: { ...player, money: amount } });
    },

    setActiveFuel(amount) {
      const { vehicles, activeVehicleId } = useGameStateStore.getState();
      const vehicle = activeVehicleOf(vehicles, activeVehicleId);
      if (!vehicle || !Number.isFinite(amount) || amount < 0 || amount > vehicle.specs.fuelCapacity) {
        throw new Error("Baki tenaga ujian tidak sah");
      }
      useGameStateStore.setState({ vehicles: vehicles.map((v) => (v === vehicle ? { ...v, fuel: amount } : v)) });
    },

    prepareVehicleRoute(route) {
      const pump = FUEL_STATIONS[0].position;
      const motor =
        route === "pam" ? { x: pump.x - 10, z: pump.z - 1, heading: Math.PI / 2 } : { x: 2, z: -65, heading: 0 };
      const pos = route === "pam" ? { x: motor.x - 1, z: motor.z } : { x: motor.x, z: motor.z - 4 };
      restoreWorld({ pos, onFoot: true, motor });
    },

    parkAtPump() {
      const { x, z } = FUEL_STATIONS[0].position;
      restoreWorld({ pos: { x, z: z + 1 }, onFoot: true, motor: { x, z, heading: Math.PI / 2 } });
    },

    prepareWorkshopCargo() {
      const { session } = useDeliveryStore.getState();
      if (!session.panelOpen || session.cargo.length > 0) throw new Error("Meja isihan belum sedia");
      const inbound = session.inbound.map((p) => ({ ...p, weight: 2, volume: 5 }));
      useDeliveryStore.setState({ session: { ...session, inbound } });
    },

    prepareBicycleCargo() {
      const { session } = useDeliveryStore.getState();
      if (!session.panelOpen || session.cargo.length > 0) throw new Error("Meja isihan belum sedia");
      const inbound = session.inbound.map((p) => ({ ...p, weight: 2, volume: 3 }));
      useDeliveryStore.setState({ session: { ...session, inbound } });
    },

    parkAt(zoneId: string): void {
      const zone = useDeliveryStore.getState().zones.find((z) => z.id === zoneId);
      if (!zone?.parking) throw new Error(`Zon tiada kotak parkir: ${zoneId}`);
      const motor = { x: zone.parking.x, z: zone.parking.z, heading: Math.PI / 2 };
      restoreWorld({ pos: { x: motor.x, z: motor.z - 1 }, onFoot: true, motor });
    },

    cameraSamples() {
      return readCameraSamples();
    },

    miniParcelGrip: readMiniParcelGrip,
    renderInfo() {
      return readRenderInfo();
    },
    addXP(amount: number) {
      useGameStateStore.getState().addXP(amount);
    },
  };
  // Attach stores for direct access
  (api as MksTestApi & { store: unknown }).store = { getState: () => useGameStateStore.getState() };
  return api;
}
