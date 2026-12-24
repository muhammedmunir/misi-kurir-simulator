import { deringTelefon } from "@/audio/sound";
import { dahulukan, panggilanAktif, pilihPanggilan } from "@/career/panggilan";
import { playerState } from "@/components/3d/player/world-state";
import { zoneById } from "@/lib/delivery-system";
import { formatJam, formatRinggit } from "@/lib/utils";
import { useDeliveryStore } from "@/store/delivery";
import { useGameStateStore } from "@/store/gamestate";
import { modelOf } from "@/vehicles/catalog";
import { namaPenerima } from "@/world/premises";
import { useEffect, useState } from "react";

/** Kurier baharu menghabiskan penghantaran pertamanya tanpa gangguan. */
const SELEPAS_SERAHAN = 3;

/** Solo sahaja. Mendengar panggilan semasa pemain di jalan, kemudian mengumumkannya sekali. */
export function NotisPanggilan() {
  const [teks, setTeks] = useState<string>();
  useEffect(() => {
    const id = window.setInterval(() => {
      const { player, career, worldMinutes: minit, activeVehicleId } = useGameStateStore.getState();
      if ((player?.successfulDeliveries ?? 0) < SELEPAS_SERAHAN) return;
      const { session } = useDeliveryStore.getState();
      if (!session.manifest || career.panggilan?.manifest === session.manifest.id) return;
      const p = pilihPanggilan(session, {
        kini: Date.now(),
        minit,
        dari: playerState.getPosition(),
        laju: modelOf(activeVehicleId)?.topSpeed ?? 8,
        zon: zoneById,
      });
      if (!p) return;
      useGameStateStore.setState((s) => ({ career: { ...s.career, panggilan: p } }));
      useDeliveryStore.setState({ session: dahulukan(session, p.zoneId) });
      deringTelefon();
      setTeks(
        `${namaPenerima(p.zoneId)} menelefon: “Boleh sampai sebelum ${formatJam(p.hingga)}?” Bonus ${formatRinggit(p.bonus)}.`,
      );
    }, 1000);
    return () => window.clearInterval(id);
  }, []);
  useEffect(() => {
    if (!teks) return;
    const id = window.setTimeout(() => setTeks(undefined), 9000);
    return () => window.clearTimeout(id);
  }, [teks]);
  return teks ? <output className="notis notis--waktu">{teks}</output> : null;
}

/** Had masa dan bonus di bawah nama alamat seterusnya, selagi masih boleh dikejar. */
export function BarisPanggilan({ zoneId }: { zoneId: string }) {
  const panggilan = useGameStateStore((s) => s.career.panggilan);
  const lewat = useGameStateStore((s) => !!panggilan && s.worldMinutes > panggilan.hingga);
  const session = useDeliveryStore((s) => s.session);
  if (lewat || panggilan?.zoneId !== zoneId || !panggilanAktif(panggilan, session, panggilan.hingga)) return null;
  return (
    <p className="hud-bottom__panggilan">
      Sebelum {formatJam(panggilan.hingga)} · bonus {formatRinggit(panggilan.bonus)}
    </p>
  );
}
