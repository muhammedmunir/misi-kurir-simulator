import { badges } from "@/career/missions";
import { SOLO_START } from "@/components/3d/player/new-game-start";
import { getWorldState, restoreWorld } from "@/components/3d/player/world-state";
import { BULK_ZONE_IDS, bulkBatchFor, generateBulkInbound } from "@/delivery/bulk";
import { generatePalletInbound, palletBatchFor } from "@/delivery/pallet";
import { DELIVERY_ZONES, createSession } from "@/lib/delivery-system";
import { useOnlineWorld } from "@/lib/online-world";
import { saveBackends } from "@/save/backend";
import { loadSaved } from "@/save/save-game";
import { useDeliveryStore as delivery } from "@/store/delivery";
import { useSceneStore } from "@/store/game";
import { useGameStateStore as game } from "@/store/gamestate";
import { Scene } from "@/types/scene";
import { VEHICLE_CATALOG, modelOf } from "@/vehicles/catalog";
import { dispatch, generateInbound, inboundBatchFor, loadOntoVehicle, scanPacket } from "@/warehouse/warehouse-logic";
import { isRaining } from "@/world/daytime";
import { INDUSTRIAL_ZONES } from "@/world/industrial";
import { useEffect } from "react";
import "./full-panel.css";

async function start() {
  if (!(await loadSaved(saveBackends.current)).ok) {
    restoreWorld(SOLO_START);
    game.getState().createNewGame("Penguji");
  }
  useSceneStore.getState().navigate(Scene.GAME);
}
let starting: Promise<void> | undefined;
function fill() {
  const model = modelOf(game.getState().activeVehicleId);
  if (!model) return;
  const { deps } = delivery.getState();
  const now = Date.now();
  const { packets, targets } =
    model.kind === "lori"
      ? generatePalletInbound(palletBatchFor(model), INDUSTRIAL_ZONES, "Gudang", deps, now)
      : model.kind === "van"
        ? generateBulkInbound(
            bulkBatchFor(model),
            DELIVERY_ZONES.filter((z) => BULK_ZONE_IDS.includes(z.id)),
            "Gudang",
            deps,
            now,
          )
        : generateInbound(
            inboundBatchFor(model),
            DELIVERY_ZONES.filter((z) => z.type === "delivery"),
            "Gudang",
            deps,
            now,
            100,
          );
  const share = (limit: number, i: number) =>
    Math.floor((limit * (i + 1)) / packets.length) - Math.floor((limit * i) / packets.length);
  const inbound = packets.map((p, i) => ({
    ...p,
    weight: share(model.cargo.maxWeight, i),
    volume: share(model.cargo.maxVolume, i),
  }));
  let session = { ...createSession(), inbound, targets };
  for (const p of inbound) {
    const scan = scanPacket(session, p.id, now);
    if (!scan.ok) throw Error(scan.error);
    const load = loadOntoVehicle(scan.session, p.id, model.cargo, deps.createId, now, model.kind);
    if (!load.ok) throw Error(load.error);
    session = load.session;
  }
  const result = dispatch(session, now);
  if (!result.ok) throw Error(result.error);
  game.setState((s) => ({ career: { ...s.career, damaged: false } }));
  delivery.setState({ session: { ...result.session, carry: [] } });
}
export default function FullPanel() {
  const scene = useSceneStore((s) => s.currentScene);
  const online = useOnlineWorld((s) => s.active);
  const id = game((s) => s.activeVehicleId);
  const rain = game((s) => isRaining(s.settings.rainMode, s.worldMinutes));
  const dark = game((s) => s.worldMinutes >= 1140 || s.worldMinutes < 390);
  useEffect(() => {
    if (!starting) starting = start();
  }, []);
  useEffect(() => {
    if (scene !== Scene.GAME || online) return;
    game.setState((s) => ({
      career: { ...s.career, badges: [...badges], damaged: false },
      player: s.player && {
        ...s.player,
        level: 99,
        unlockedAreas: ["bandar", "perumahan", "pasar", "industri"],
        xp: 0,
        xpToNext: Math.floor(100 * 1.3 ** 98),
        reputation: 100,
        money: 9999999,
      },
      vehicles: s.vehicles.map((v) => ({ ...v, owned: true, unlocked: true })),
    }));
  }, [scene, online]);
  if (scene !== Scene.GAME || online) return null;
  return (
    <details className="full-panel">
      <summary>Mod ujian</summary>
      <select
        aria-label="Kenderaan"
        value={id}
        onChange={(e) => {
          const world = getWorldState();
          delivery.getState().reset();
          game.setState({ activeVehicleId: e.target.value });
          restoreWorld({ ...world, motor: { ...world.motor, ...world.pos }, onFoot: false });
        }}
      >
        {VEHICLE_CATALOG.map((v) => (
          <option key={v.id} value={v.id}>
            {v.name}
          </option>
        ))}
      </select>
      <select
        aria-label="Teleport"
        value=""
        onChange={(e) => {
          const to = e.target.value;
          if (to === "pam") window.__mks?.parkAtPump();
          else {
            window.__mks?.goTo(to);
            const w = getWorldState();
            restoreWorld({ ...w, motor: { ...w.pos, z: w.pos.z + 3, heading: Math.PI } });
          }
        }}
      >
        <option disabled value="">
          Teleport
        </option>
        <option value="zone-pickup-1">Gudang</option>
        <option value="pam">Pam</option>
        {DELIVERY_ZONES.filter((z) => z.type === "delivery").map((zone, i) => (
          <option key={zone.id} value={zone.id}>
            Zon {i + 1}
          </option>
        ))}
      </select>
      <button type="button" onClick={() => window.__mks?.setWorldMinutes(dark ? 780 : 1380)}>
        {dark ? "Siang" : "Malam"}
      </button>
      <button type="button" onClick={() => game.getState().setRainMode(rain ? "off" : "on")}>
        {rain ? "Hentikan hujan" : "Hujan"}
      </button>
      <button type="button" onClick={fill}>
        Isi parsel penuh
      </button>
    </details>
  );
}
