import { kosLevel } from "@/career/tahap";
import { livePeds } from "@/components/3d/Pedestrians";
import {
  finishMotorTransition,
  getWorldState,
  playerState,
  readActionButton,
  restoreWorld,
} from "@/components/3d/PlayerController";
import { setCameraOverride } from "@/components/3d/camera-override";
import { type CharacterSet, isCharacterSet, useCharacterSet } from "@/components/3d/character-style";
import { MOTOR_START } from "@/components/3d/player/constants";
/** API ujian dev untuk E2E Playwright. Hanya wujud dalam `vite dev`. */
import { SOLO_START } from "@/components/3d/player/new-game-start";
import { generateBulkInbound } from "@/delivery/bulk";
import type { CustomerMood } from "@/delivery/customer";
import { createPacket } from "@/delivery/packet";
import { generatePalletInbound, isPallet, palletBatchFor } from "@/delivery/pallet";
import { createSession } from "@/lib/delivery-system";
import { findNearbyInteractable } from "@/lib/delivery-utils";
import {
  LANE_OFFSET,
  clearLiveTraffic,
  liveTraffic,
  parkTraffic,
  queueTrafficMove,
  requestLaneClear,
  setLiveTraffic,
} from "@/lib/npc-traffic";
import {
  dropOnlineConnection,
  leaveRoom,
  sendOnlinePosition,
  useOnline,
  withManualOnlinePresence,
} from "@/lib/online-client";
import { receiveSnapshot, remoteView } from "@/lib/online-remotes";
import { enterOnlineWorld, useOnlineWorld } from "@/lib/online-world";
import { type JenisTempat, tempatTerbuka } from "@/malam/tempat";
import { ONLINE_SPAWN, REMOTE_KINDS, type RemoteKind } from "@/online/presence";
import type { SnapEntry } from "@/online/protocol";
import { pauseAutosave } from "@/save/autosave";
import { useDeliveryStore } from "@/store/delivery";
import { useSceneStore } from "@/store/game";
import { useGameStateStore } from "@/store/gamestate";
import type { ManifestSummary } from "@/types/delivery";
import { Scene } from "@/types/scene";
import { carBody, carExitPosition } from "@/vehicles/car";
import { SCOOTER_ID, modelOf } from "@/vehicles/catalog";
import { CHARGE_STATIONS } from "@/vehicles/charge-stations";
import { FUEL_STATIONS } from "@/vehicles/fuel-stations";
import { activeVehicleOf } from "@/vehicles/garage";
import { upgradeLevel } from "@/vehicles/scooter-economy";
import { MINUTES_PER_DAY } from "@/world/daytime";
import type { InstancedMesh, Material, Mesh, MeshStandardMaterial, Object3D } from "three";
import {
  type CameraSample,
  type RigProportion,
  readActiveScene,
  readBulkGrip,
  readCameraInfo,
  readCameraSamples,
  readCameraView,
  readCarryInfo,
  readHandGap,
  readMiniParcelGrip,
  readPedalGap,
  readReceiverInfo,
  readRenderInfo,
  readRiderGap,
  readRigProportions,
} from "./render-info";

export type { ManifestSummary } from "@/types/delivery";

/** Pembilang id kereta ujian `npc-ujian-*` (spawnTraffic, Pelan 041c). */
let spawnCounter = 0;

export interface MksState {
  scene: string;
  phase: string;
  money: number | null;
  onFoot: boolean;
  motorTransition: ReturnType<typeof playerState.motorTransition>;
  /**
   * Masa peralihan naik/turun dalam detik simulasi (`null` tiada peralihan).
   * `approachTime` ialah tempoh kamera menyusul ke sisi kenderaan semasa naik.
   * Ujian e2e guna ini untuk mengukur kadar dalam masa simulasi: pada mesin
   * perlahan kadar frame boleh ~3 FPS, jadi masa pelayar tidak boleh dipakai.
   */
  transitionTiming: ReturnType<typeof playerState.getTransitionTiming>;
  motor: ReturnType<typeof getWorldState>["motor"];
  motorSpeed: number;
  /** Casis kenderaan aktif: "kereta" jika kind kereta, selain itu "motor". */
  chassis: "motor" | "kereta";
  /** Condongan semasa (rad); kereta sentiasa 0. */
  lean: number;
  scooter: { fuel: number; cargoLevel: number } | null;
  activeVehicleId: string;
  vehicle: { id: string; fuel: number; fuelCapacity: number; energy: string } | null;
  ownedVehicleIds: string[];
  visualPos: { x: number; y: number; z: number };
  seatBlend: number;
  nearbyZoneId: string | null;
  /** Panel gudang/handover masih terbuka? `interactPaused` menyekat butang E. */
  panelOpen: boolean;
  actionLabel: string;
  cargo: { id: string; status: string; target: string; cod: number; pallet?: true }[];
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
  onlineDemo(others: number, vk?: RemoteKind, rupa?: string[]): void;
  onlineDrop(): void;
  pedestrians(): unknown[];
  onlineWorld(): { active: boolean; remotes: typeof remoteView.current };
  finishMotorTransition(): void;
  setCharacterSet(id: CharacterSet): void;
  setNextCustomer(mood: CustomerMood): void;
  /** Papar notis serahan tanpa notis interaksi, untuk menguji pertindihan dengan notis simpanan. */
  showCompleteMessage(message: string): void;
  previewHandover(zoneId: string): void;
  goTo(zoneId: string): void;
  travelTo(zoneId: string): Promise<void>;
  /** Berdiri di sebelah motor (motor tidak bergerak). */
  goToMotor(): void;
  /** Berdiri 2.5 m di belakang kenderaan di tempat letak gudang: kamera belakang membingkai pemain dan kenderaan. */
  restoreNearCar(): void;
  prepareScooterRide(): void;
  prepareWorkshopCargo(): void;
  prepareBicycleCargo(): void;
  setMoney(amount: number): void;
  /** Kurier pada level ini dengan semua ciri terbuka, tanpa hadiah wang level. */
  kurierLama(level: number): void;
  /** Beli kenderaan (dev) — memintas butang Pengedar untuk ujian e2e. */
  beliKenderaan(id: string): void;
  /** Guna (tukar kenderaan aktif) — memintas butang Pengedar; perlu di gudang. */
  gunaKenderaan(id: string): void;
  /** Tetapkan waktu dunia (minit 0…1439) untuk tangkapan siang/malam. */
  setWorldMinutes(minutes: number): void;
  /** Henti autosave (dev) — dipanggil sebelum muat semula dalam ujian keserasian simpanan. */
  hentiAutosave(): void;
  setActiveFuel(amount: number): void;
  prepareVehicleRoute(route: "jalan" | "pam" | "dinding" | "alamat"): void;
  /** Letakkan satu kereta trafik di lorong sebelah kanan pemain (bukti gaya seni sama, warna berbeza). */
  besideTraffic(): void;
  /** Kosongkan lorong pemain (semua kereta trafik dipindah ke jalan lain dan diparkir) supaya ujian pecut tidak terhalang. */
  clearLane(): void;
  /**
   * Spawn kereta trafik ujian deterministik (dev, e2e 041c lawan arus): kereta
   * `npc-ujian-` di lorong yang diberi, memandu mengikut `direction` pada paksi
   * jalan. Berbeza dengan trafik rawak: kedudukannya boleh diramal ujian.
   * Memulangkan id kereta supaya ujian boleh mengesan kedudukannya.
   */
  spawnTraffic(opts: {
    roadAxis: "x" | "z";
    roadValue: number;
    direction: 1 | -1;
    /** Kedudukan pada paksi jalan (z untuk roadAxis "z", x sebaliknya). */
    along: number;
    speed?: number;
  }): string;
  parkAtPump(): void;
  parkAtCharger(id: string): void;
  /** Pemain di pintu bilik sewa, bengkel atau gerai; `kenderaan` diparkir di petaknya. */
  goToTempat(jenis: JenisTempat, kenderaan?: boolean): void;
  /** Motor diparkir di kotak parkir alamat; pemain berdiri di sebelahnya (ganti pemanduan). */
  parkAt(zoneId: string): void;
  /** Keadaan dan tenaga kenderaan aktif, bagi kurier yang sudah melepasi serahan pertama. */
  hauskanKenderaan(ubah: { condition?: number; fuel?: number }): void;
  /** Letak kenderaan di titik ini dengan kurier berdiri di sebelah kirinya. */
  letakKenderaan(x: number, z: number, heading: number): void;
  miniParcelGrip(): ReturnType<typeof readMiniParcelGrip>;
  prepareCarry(count: number): void;
  carryInfo(): ReturnType<typeof readCarryInfo>;
  receiverInfo(zoneId: string): ReturnType<typeof readReceiverInfo>;
  prepareBulkCarry(): void;
  preparePallets(zoneId: string, count: number): void;
  bulkGrip(): ReturnType<typeof readBulkGrip>;
  /**
   * Jarak tapak kaki kurier ke pedal basikal (dev, e2e 041d): `left`/`right`
   * dalam m, `crank` sudut engkol (rad); `null` jika tidak menunggang basikal.
   */
  pedalGap(): ReturnType<typeof readPedalGap>;
  riderGap(): number | null;
  /** Nisbah kadar badan setiap watak Mini yang dipaparkan (dev, Pelan 041b C). */
  rigProportions(): RigProportion[];
  renderInfo(): { calls: number; triangles: number } | null;
  /** Kedudukan kereta trafik yang hidup (dev): untuk mengukur anjakan semasa e2e 041b A. */
  npcTraffic(): { id: string; x: number; z: number; axis: "x" | "z"; dir: 1 | -1; speed: number }[];
  /** Letakkan pemain berjalan di kedudukan (x, z) dengan arah pandangan `heading` (dev, e2e 041b A). */
  standAt(x: number, z: number, heading: number): void;
  /**
   * Tetapkan kamera ke kedudukan udara tetap (dev, tangkapan 041b): `null`
   * memulangkan kamera ikut pemain. CameraFollow menyemak override ini setiap
   * frame, jadi kamera tidak ditimpa semasa override aktif.
   */
  aerialCamera(on: boolean): void;
  /** Sampel kamera per frame (dev): untuk mengukur gegaran kamera. */
  cameraSamples(): CameraSample[];
  /** Tambah XP ke pemain (dev) — memicu naik level jika melebihi had. */
  addXP(amount: number): void;
  /**
   * Keadaan kereta pemain dalam babak (dev, e2e 041c): bilangan roda yang
   * `visible` (rantai induk turut visible), sama ada badan memakai `map` atlas
   * Car Kit asal, dan bilangan bahan unik pada mesh badan. `null` jika kereta
   * tiada dalam babak.
   */
  playerCarInfo(): { visibleWheels: number; bodyTextured: boolean; bodyMaterials: number } | null;
  cameraInfo(): ReturnType<typeof readCameraInfo>;
  cameraView(): ReturnType<typeof readCameraView>;
  handGap(): ReturnType<typeof readHandGap>;
}

declare global {
  interface Window {
    __mks?: MksTestApi & { store?: { getState: () => unknown } };
  }
}

/** Arah kenderaan untuk parkAt: arah pemanduan terakhir, atau 0 jika belum dipandu dari titik mula. */
function arahLetak(): number {
  const { motor } = getWorldState();
  const { x, z } = SOLO_START.motor;
  return motor.x === x && motor.z === z ? 0 : motor.heading;
}

export function createTestApi(): MksTestApi {
  const api: MksTestApi = {
    onlineDrop: dropOnlineConnection,
    pedestrians: () => livePeds.current,
    onlineDemo(others, vk, rupa = ["lelaki-biru", "perempuan-merah", "perempuan-hijau"]) {
      leaveRoom();
      if (!enterOnlineWorld(SCOOTER_ID)) return;
      const positions = [
        [-3, 9],
        [3, 15],
        [-2, 24],
        [4, 44],
        [-5, 56],
        [7, 74],
        [-8, 94],
      ];
      const players = Array.from({ length: Math.min(7, Math.max(0, others)) }, (_, i) => ({
        id: `demo-${i + 1}`,
        name: `Demo ${i + 1}`,
        look: rupa[i % rupa.length],
      }));
      const entries = players.map<SnapEntry>(({ id }, i) => {
        const [x, z] = positions[i];
        return [id, ONLINE_SPAWN.x + x, ONLINE_SPAWN.z + z, 0, vk ?? REMOTE_KINDS[i % REMOTE_KINDS.length], 0];
      });
      const you = "demo-self";
      const roster = [{ id: you, name: "Pemain online" }, ...players];
      useOnline.setState({
        code: "DEMO",
        you,
        players: roster,
        board: [],
      });
      receiveSnapshot(entries);
      const interval = window.setInterval(() => receiveSnapshot(entries), 500);
      const unsubscribe = useOnlineWorld.subscribe(({ active }) => {
        if (active) return;
        window.clearInterval(interval);
        unsubscribe();
        useOnline.setState({ code: null, you: null, players: [], board: null, wallet: null });
      });
      useSceneStore.setState({ currentScene: Scene.GAME, nextScene: null, isTransitioning: false });
    },
    onlineWorld() {
      return { active: useOnlineWorld.getState().active, remotes: remoteView.current };
    },
    finishMotorTransition,
    setCharacterSet(id) {
      if (!isCharacterSet(id)) throw new Error(`Set watak tidak sah: ${id}`);
      if (id === "mini" && new URLSearchParams(window.location.search).get("watak") !== "mini")
        throw Error("Mini memerlukan ?watak=mini");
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
        transitionTiming: playerState.getTransitionTiming(),
        motor: world.motor,
        motorSpeed: playerState.getSpeed(),
        chassis: model?.kind === "kereta" ? "kereta" : "motor",
        lean: playerState.getLean(),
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
        /** Panel gudang/handover masih terbuka? `interactPaused` menyekat butang E. */
        panelOpen: session.panelOpen,
        actionLabel,
        cargo: session.cargo.map((p) => ({
          id: p.id,
          status: p.status,
          target: session.targets[p.id] ?? "",
          ...(isPallet(p) ? { pallet: true as const } : {}),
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
      restoreWorld({ ...getWorldState(), pos: zone.position, onFoot: true });
      const { pos } = getWorldState();
      const delivery = useDeliveryStore.getState();
      delivery.setPlayerPosition(pos);
      delivery.setNearbyZone(findNearbyInteractable(pos, zones));
    },

    async travelTo(zoneId: string): Promise<void> {
      const delivery = useDeliveryStore.getState();
      const zone = delivery.zones.find((candidate) => candidate.id === zoneId);
      if (!zone) throw new Error(`Zon tidak wujud: ${zoneId}`);
      const start = getWorldState();
      const distance = Math.hypot(zone.position.x - start.pos.x, zone.position.z - start.pos.z);
      const steps = Math.max(1, Math.ceil(distance / 8));
      await withManualOnlinePresence(async () => {
        restoreWorld({ ...start, onFoot: true });
        sendOnlinePosition();
        for (let i = 1; i <= steps; i++) {
          await new Promise<void>((resolve) => setTimeout(resolve, 1000));
          restoreWorld({
            pos: {
              x: start.pos.x + ((zone.position.x - start.pos.x) * i) / steps,
              z: start.pos.z + ((zone.position.z - start.pos.z) * i) / steps,
            },
            onFoot: true,
            motor: start.motor,
          });
          sendOnlinePosition();
          const { pos } = getWorldState();
          delivery.setPlayerPosition(pos);
          delivery.setNearbyZone(findNearbyInteractable(pos, delivery.zones));
        }
        if (useDeliveryStore.getState().session.nearbyZone?.id !== zoneId) {
          throw new Error(`Zon tidak dicapai: ${zoneId}`);
        }
      });
    },

    goToMotor(): void {
      const { motor } = getWorldState();
      restoreWorld({ pos: { x: motor.x + 1, z: motor.z }, onFoot: true, motor });
      // Ujian boleh menekan E sebelum bingkai seterusnya menyegerakkan zon.
      const { pos } = getWorldState();
      const delivery = useDeliveryStore.getState();
      delivery.setPlayerPosition(pos);
      delivery.setNearbyZone(findNearbyInteractable(pos, delivery.zones));
    },

    restoreNearCar(): void {
      // Berdiri 2.5 m di belakang kenderaan (heading 0 → belakang = -z): masih dalam
      // MOUNT_DISTANCE 3, jadi butang MASUK KERETA muncul, dan kamera berjalan kaki
      // (8 m di belakang pemain) membingkai pemain dan kereta sekali.
      const motor = { x: MOTOR_START.x, z: MOTOR_START.z, heading: 0, speed: 0 };
      restoreWorld({ pos: { x: MOTOR_START.x, z: MOTOR_START.z - 2.5 }, onFoot: true, motor });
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

    kurierLama(level) {
      useGameStateStore.setState(({ player }) => {
        if (!player) throw new Error("Tiada pemain ujian");
        const { kerjaya: _, ...lama } = player;
        return { player: { ...lama, level, xp: 0, xpToNext: kosLevel(level) } };
      });
    },

    beliKenderaan(id) {
      const result = useGameStateStore.getState().buyVehicle(id);
      if (!result.ok) throw new Error(result.reason);
    },

    gunaKenderaan(id) {
      const result = useGameStateStore.getState().switchVehicle(id);
      if (!result.ok) throw new Error(result.reason);
    },

    setWorldMinutes(minutes) {
      if (!Number.isFinite(minutes)) throw new Error("Minit tidak sah");
      const wrapped = ((Math.floor(minutes) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
      useGameStateStore.setState({ worldMinutes: wrapped });
    },

    hentiAutosave() {
      pauseAutosave();
    },

    hauskanKenderaan(ubah) {
      useGameStateStore.setState((s) => ({
        player: s.player && { ...s.player, successfulDeliveries: Math.max(10, s.player.successfulDeliveries) },
        vehicles: s.vehicles.map((v) => (v.id === s.activeVehicleId ? { ...v, ...ubah } : v)),
      }));
    },

    letakKenderaan(x, z, heading) {
      const pos = { x: x + Math.cos(heading) * 1.4, z: z - Math.sin(heading) * 1.4 };
      restoreWorld({ pos, onFoot: true, motor: { x, z, heading }, pandang: heading });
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
      if (route === "dinding") {
        // Depan segmen dinding gudang kiri pintu (x 10..17, z 12.8..13.2), menghala +z; pameran kenderaan di sebelah kanan.
        restoreWorld({ pos: { x: 12.1, z: 7 }, onFoot: true, motor: { x: 14, z: 7, heading: 0 } });
        return;
      }
      if (route === "alamat") {
        // 2 m dari pintu zone-delivery-1 supaya zon interaksi aktif semasa di dalam kereta.
        const zone = useDeliveryStore.getState().zones.find((z) => z.id === "zone-delivery-1");
        if (!zone) throw new Error("Zon alamat ujian tidak wujud");
        const motor = { x: zone.position.x, z: zone.position.z + 2, heading: 0 };
        restoreWorld({ pos: { x: motor.x - 1.9, z: motor.z }, onFoot: true, motor });
        return;
      }
      const motor =
        route === "pam" ? { x: pump.x - 10, z: pump.z - 1.4, heading: Math.PI / 2 } : { x: 2, z: -65, heading: 0 };
      const pos = route === "pam" ? { x: motor.x - 1, z: motor.z } : { x: motor.x, z: motor.z - 4 };
      // Laluan "jalan" diukur sehingga laju maksimum: kereta NPC yang melanggar
      // mengurangkan laju (×0.2), jadi lorong itu dikosongkan untuk ujian ini.
      if (route === "jalan") clearLiveTraffic();
      restoreWorld({ pos, onFoot: true, motor });
    },

    besideTraffic() {
      const motor = getWorldState().motor;
      // Lorong kanan jalan z = 0 (pemain memandu +z): kereta trafik 6 m di hadapan,
      // menghala +z juga, supaya kamera belakang menangkap kedua-dua kereta sebelah-menyebelah.
      // Kereta ujian ini diparkir (tidak memandu) supaya komposisi gambar kekal.
      const position = { x: motor.x + LANE_OFFSET, z: motor.z + 6 };
      setLiveTraffic([
        {
          id: "npc-ujian-sebelah",
          position,
          heading: 0,
          speed: 0,
          color: "#c0392b",
          roadAxis: "z",
          roadValue: 0,
          direction: 1,
        },
      ]);
      parkTraffic(["npc-ujian-sebelah"]);
      queueTrafficMove({
        id: "npc-ujian-sebelah",
        position,
        heading: 0,
        roadAxis: "z",
        roadValue: 0,
        direction: 1,
        speed: 0,
        spawn: true,
      });
    },

    spawnTraffic({ roadAxis, roadValue, direction, along, speed = 4 }) {
      // Lorong memandu: sebelah kiri jalan mengikut arah (Malaysia), sama seperti
      // generateNPCTraffic — supaya kereta benar-benar "melawan arus" pemain.
      const lane = roadValue + (roadAxis === "z" ? LANE_OFFSET : -LANE_OFFSET) * direction;
      const id = `npc-ujian-${spawnCounter++}`;
      const heading = roadAxis === "z" ? (direction === 1 ? 0 : Math.PI) : direction === 1 ? Math.PI / 2 : -Math.PI / 2;
      const position = roadAxis === "z" ? { x: lane, z: along } : { x: along, z: lane };
      queueTrafficMove({ id, position, heading, roadAxis, roadValue, direction, speed, spawn: true });
      return id;
    },

    clearLane(): void {
      requestLaneClear();
    },

    parkAtPump() {
      // Selari dengan lorong di antara dua pam yang padat, menghala keluar dari kedai. Pemain berdiri 1 m di
      // belakang kenderaan, jadi kamera berjalan kaki memandang melalui pemain ke arah kenderaan.
      const { x, z } = FUEL_STATIONS[0].position;
      restoreWorld({ pos: { x, z: z - 1 }, onFoot: true, motor: { x, z, heading: 0 } });
    },

    parkAtCharger(id) {
      const station = CHARGE_STATIONS.find((s) => s.id === id);
      if (!station) throw new Error(`Stesen tidak ditemui: ${id}`);
      const { x, z } = station.position;
      const heading = arahLetak();
      restoreWorld({
        pos: { x: x - Math.sin(heading), z: z - Math.cos(heading) },
        onFoot: true,
        motor: { x, z, heading },
      });
    },

    goToTempat(jenis, kenderaan) {
      const tempat = tempatTerbuka(false).find((t) => t.jenis === jenis);
      if (!tempat) throw new Error(`Tempat tidak ditemui: ${jenis}`);
      const kini = getWorldState();
      // Ganti berjalan ke sana, bukan memuat simpanan: pesanan yang diterima dalam telefon kekal.
      restoreWorld(
        {
          pos: tempat.position,
          onFoot: true,
          motor: kenderaan ? { ...tempat.parking, heading: kini.motor.heading } : kini.motor,
        },
        true,
      );
      const delivery = useDeliveryStore.getState();
      delivery.setPlayerPosition(tempat.position);
      delivery.setNearbyZone(findNearbyInteractable(tempat.position, delivery.zones));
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
      // Heading kenderaan dikekalkan (bukan dipaksa): pemain berdiri 1 m di belakang
      // kenderaan mengikut heading kenderaan supaya kamera membingkai kedua-duanya,
      // apa pun arah pemanduan terakhir.
      const motor = { heading: arahLetak() };
      restoreWorld({
        pos: {
          x: zone.parking.x - Math.sin(motor.heading),
          z: zone.parking.z - Math.cos(motor.heading),
        },
        onFoot: true,
        motor: { x: zone.parking.x, z: zone.parking.z, heading: motor.heading },
      });
    },

    cameraSamples() {
      return readCameraSamples();
    },

    miniParcelGrip: readMiniParcelGrip,
    bulkGrip: readBulkGrip,
    carryInfo: readCarryInfo,
    receiverInfo: readReceiverInfo,
    prepareCarry(count) {
      const delivery = useDeliveryStore.getState();
      const zone = delivery.zones.find((z) => z.id === "zone-delivery-4");
      if (!zone) throw new Error("Alamat ujian parsel tidak wujud");
      const pos = zone.position;
      restoreWorld({ pos, onFoot: true, motor: { ...MOTOR_START, heading: 0 } });
      const now = Date.now();
      const cargo = Array.from({ length: count }, (_, i) => ({
        ...createPacket({
          id: `ujian-bawa-${i}`,
          trackingNumber: `UJIAN-BAWA-${i}`,
          senderAddress: "Gudang",
          receiverName: zone.name,
          receiverAddress: zone.name,
          areaCode: zone.areaCode ?? "",
          weight: 1,
          volume: 1,
          now,
        }),
        status: "out_for_delivery" as const,
      }));
      useDeliveryStore.setState({
        session: {
          ...createSession(),
          phase: "delivering",
          cargo,
          targets: Object.fromEntries(cargo.map((p) => [p.id, zone.id])),
          carry: cargo.map((p) => p.id),
        },
      });
      delivery.setPlayerPosition(pos);
      delivery.setNearbyZone(zone);
    },
    prepareBulkCarry() {
      const { zones, deps } = useDeliveryStore.getState();
      const zone = zones.find((z) => z.id === "zone-delivery-3");
      const warehouse = zones.find((z) => z.id === "zone-pickup-1");
      if (!zone || !warehouse) throw new Error("Zon ujian pukal tidak wujud");
      restoreWorld({ pos: warehouse.position, onFoot: true, motor: { ...warehouse.position, heading: 0 } });
      useDeliveryStore.getState().setNearbyZone(warehouse);
      if (!useGameStateStore.getState().vehicles.some((v) => v.id === "van-kargo" && v.owned)) {
        api.kurierLama(20);
        api.setMoney(40000);
        api.beliKenderaan("van-kargo");
      }
      if (useGameStateStore.getState().activeVehicleId !== "van-kargo") api.gunaKenderaan("van-kargo");

      const now = Date.now();
      const { packets, targets } = generateBulkInbound(1, [zone], warehouse.name, deps, now);
      const id = packets[0].id;
      useDeliveryStore.setState({ session: { ...createSession(), inbound: packets, targets } });
      const delivery = useDeliveryStore.getState();
      delivery.scan(id, now);
      delivery.load(id, now);
      delivery.dispatch(now);
      const motor = { x: zone.position.x + 2.4, z: zone.position.z, heading: 0 };
      restoreWorld({ pos: zone.position, onFoot: true, motor });
      delivery.setPlayerPosition(zone.position);
      delivery.setNearbyZone(zone);
      delivery.takeFromMotor(motor, now);
      if (!useDeliveryStore.getState().session.carry?.includes(id)) throw new Error("Kotak pukal tidak di tangan");
    },
    preparePallets(zoneId, count) {
      const delivery = useDeliveryStore.getState();
      const zone = delivery.zones.find((z) => z.id === zoneId && z.areaCode === "industri");
      const warehouse = delivery.zones.find((z) => z.type === "pickup");
      const dock = zone?.parking;
      const id = "lori-kargo";
      const truck = modelOf(id);
      if (!zone || !dock || !warehouse || !truck) throw new Error("Zon ujian palet tidak wujud");
      if (!Number.isInteger(count) || count < 1 || count > palletBatchFor(truck))
        throw new Error("Bilangan palet ujian tidak sah");

      restoreWorld({ pos: warehouse.position, onFoot: true, motor: { ...warehouse.position, heading: 0 } });
      delivery.setPlayerPosition(warehouse.position);
      delivery.setNearbyZone(warehouse);
      const game = useGameStateStore.getState();
      if (!game.vehicles.some((v) => v.id === id && v.owned)) {
        if ((game.player?.money ?? 0) < truck.price) api.setMoney(truck.price);
        if ((game.player?.level ?? 0) < (truck.minLevel ?? 0)) api.addXP(50000);
        api.beliKenderaan(id);
      }
      if (useGameStateStore.getState().activeVehicleId !== id) api.gunaKenderaan(id);

      const now = Date.now();
      const { packets, targets } = generatePalletInbound(count, [zone], warehouse.name, delivery.deps, now);
      useDeliveryStore.setState({ session: { ...createSession(), inbound: packets, targets } });
      delivery.setNearbyZone(warehouse);
      delivery.interact(now, { onFoot: true, vehicle: "lori" });
      for (const packet of packets) {
        delivery.scan(packet.id, now);
        delivery.load(packet.id, now);
      }
      delivery.dispatch(now);
      const { session } = useDeliveryStore.getState();
      if (session.phase !== "delivering" || session.cargo.length !== count)
        throw new Error("Manifest palet ujian tidak lengkap");

      // Teleport ke dok melangkau masa perjalanan yang biasanya menghabiskan cooldown gudang.
      useDeliveryStore.setState({ session: { ...session, cooldownUntil: 0 } });
      const motor = { x: dock.x, z: dock.z, heading: Math.PI };
      restoreWorld({ pos: carExitPosition(motor, carBody("lori")), onFoot: true, motor });
      const { pos } = getWorldState();
      delivery.setPlayerPosition(pos);
      delivery.setNearbyZone(findNearbyInteractable(pos, delivery.zones));
    },
    pedalGap: readPedalGap,
    riderGap: readRiderGap,
    rigProportions: readRigProportions,
    renderInfo() {
      // Bandar juga dilukis di belakang menu; ukuran hanya bermakna semasa bermain.
      return document.querySelector(".app-root:not([data-bermain])") ? null : readRenderInfo();
    },
    npcTraffic() {
      return liveTraffic().map((v) => ({
        id: v.id,
        x: v.position.x,
        z: v.position.z,
        axis: v.roadAxis,
        dir: v.direction,
        speed: v.speed,
      }));
    },
    standAt(x, z, heading) {
      // Trafik hidup ditulis semula setiap frame oleh NPCTraffic, jadi ukuran lawan arus
      // guna kereta semula jadi; pemain sahaja dipindah ke kedudukan ujian (Pelan 041b A).
      const motor = getWorldState().motor;
      restoreWorld({ pos: { x, z }, onFoot: true, motor: { ...motor, heading } });
    },
    aerialCamera(on) {
      // Tangkapan udara simpang (Pelan 041b): kamera tetap dari atas, memandang
      // simpang (0,0). CameraFollow menyemak override ini setiap frame.
      setCameraOverride(on ? { position: { x: 0, y: 90, z: 26 }, lookAt: { x: 0, y: 0, z: 0 } } : null);
    },
    addXP(amount: number) {
      useGameStateStore.getState().addXP(amount);
    },
    playerCarInfo() {
      // Babak dipegang oleh RenderInfoProbe (dev sahaja); kereta pemain ialah
      // kumpulan `player-car` dalam babak itu.
      const scene = readActiveScene();
      const car = scene?.getObjectByName("player-car");
      if (!car) return null;
      const wheels = car.getObjectByName("car-wheels") as InstancedMesh | undefined;
      let visibleWheels = wheels?.isInstancedMesh ? wheels.count : 0;
      for (let node: Object3D | undefined | null = wheels; node; node = node.parent) {
        if (!node.visible) visibleWheels = 0;
      }
      const body = car.getObjectByName("body") as Mesh | undefined;
      let bodyTextured = false;
      const materials = new Set<Material>();
      if (body?.isMesh) {
        const mats = Array.isArray(body.material) ? body.material : [body.material];
        for (const m of mats) {
          materials.add(m);
          if ((m as MeshStandardMaterial).map) bodyTextured = true;
        }
      }
      return { visibleWheels, bodyTextured, bodyMaterials: materials.size };
    },
    cameraInfo: readCameraInfo,
    cameraView: readCameraView,
    handGap: readHandGap,
  };
  // Attach stores for direct access
  (api as MksTestApi & { store: unknown }).store = { getState: () => useGameStateStore.getState() };
  return api;
}
