/** API ujian dev untuk E2E Playwright. Hanya wujud dalam `vite dev`. */
import { getWorldState, motorContext, playerState, restoreWorld } from "@/components/3d/PlayerController";
import type { CustomerMood } from "@/delivery/customer";
import { getActionButton, getInteractButtonInfo } from "@/lib/interact-button";
import { type CharacterLook, setCharacterLook } from "@/store/character-look";
import { useDeliveryStore } from "@/store/delivery";
import { useSceneStore } from "@/store/game";
import { useGameStateStore } from "@/store/gamestate";
import type { ManifestSummary } from "@/types/delivery";
import { type CameraSample, readCameraSamples, readRenderInfo } from "./render-info";

export type { ManifestSummary } from "@/types/delivery";

export interface MksState {
  scene: string;
  phase: string;
  money: number | null;
  onFoot: boolean;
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
  setNextCustomer(mood: CustomerMood): void;
  setCharacterLook(look: CharacterLook): void;
  goTo(zoneId: string): void;
  /** Berdiri di sebelah motor (motor tidak bergerak). */
  goToMotor(): void;
  /** Motor diparkir di kotak parkir alamat; pemain berdiri di sebelahnya (ganti pemanduan). */
  parkAt(zoneId: string): void;
  renderInfo(): { calls: number; triangles: number } | null;
  /** Sampel kamera per frame (dev): untuk mengukur gegaran kamera. */
  cameraSamples(): CameraSample[];
}

declare global {
  interface Window {
    __mks?: MksTestApi;
  }
}

export function createTestApi(): MksTestApi {
  return {
    setCharacterLook,
    setNextCustomer(mood) {
      useDeliveryStore.setState({ nextCustomer: mood });
    },
    state(): MksState {
      const scene = useSceneStore.getState().currentScene;
      const session = useDeliveryStore.getState().session;
      const player = useGameStateStore.getState().player;
      const world = getWorldState();

      // Hitung actionLabel
      const buttonInfo = getInteractButtonInfo(session, Date.now());
      const onFoot = world.onFoot;
      const actionLabel = getActionButton(buttonInfo, motorContext()).label;

      return {
        scene,
        phase: session.phase,
        money: player?.money ?? null,
        onFoot,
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

    parkAt(zoneId: string): void {
      const zone = useDeliveryStore.getState().zones.find((z) => z.id === zoneId);
      if (!zone?.parking) throw new Error(`Zon tiada kotak parkir: ${zoneId}`);
      const motor = { x: zone.parking.x, z: zone.parking.z, heading: Math.PI / 2 };
      restoreWorld({ pos: { x: motor.x, z: motor.z - 1 }, onFoot: true, motor });
    },

    cameraSamples() {
      return readCameraSamples();
    },

    renderInfo() {
      return readRenderInfo();
    },
  };
}
