import { idKlienGoogle } from "@/lib/akaun-google";
import { type Peringatan, catatIngat, perluIngat } from "@/lib/ingat-simpan";
import { terpautGoogle } from "@/lib/online-identity";
import { saveBackends } from "@/save/backend";
import { saveNow } from "@/save/save-game";
import { useSceneStore } from "@/store/game";
import { useGameStateStore } from "@/store/gamestate";
import { Scene } from "@/types/scene";
import { useEffect, useState } from "react";
import { IkonGoogle } from "./Ikon";

/** Peringatan yang patut dipaparkan sekarang; null bagi pemain yang sudah log masuk. `hariTamat`: ringkasan hari sedang dibuka. */
export function peringatanKini(hariTamat = false): Peringatan | null {
  const { player, vehicles, career } = useGameStateStore.getState();
  if (!player || !idKlienGoogle() || terpautGoogle()) return null;
  return perluIngat({ player, vehicles, hari: career.day + (hariTamat ? 1 : 0) });
}

/**
 * Tetamu diberitahu di mana kemajuannya disimpan. Hanya dipasang dalam ringkasan hari dan pengedar kenderaan, jadi ia
 * tidak pernah muncul semasa menunggang atau menghantar. Ditunjukkan sekali bagi setiap peringkat.
 */
export function KadSimpan({ hariTamat = false }: { hariTamat?: boolean }) {
  const [papar, setPapar] = useState(() => peringatanKini(hariTamat));
  useEffect(() => {
    const id = useGameStateStore.getState().player?.id;
    if (papar && id) catatIngat(id, papar);
  }, [papar]);
  if (!papar) return null;
  return (
    <aside className="ajak-sokong kad-simpan" aria-label="Simpan kemajuan">
      <p>
        <strong>Kemajuan anda hanya ada dalam pelayar ini.</strong> Simpan dengan Google supaya ia tidak hilang dan
        boleh disambung di peranti lain.
      </p>
      <div>
        <button
          type="button"
          className="wh-btn kad-simpan__google"
          onClick={async () => {
            await saveNow(saveBackends.current, Date.now(), true);
            useSceneStore.getState().navigate(Scene.AKAUN);
          }}
        >
          <IkonGoogle saiz={20} />
          Simpan dengan Google
        </button>
        <button type="button" className="wh-btn wh-btn--sunyi" onClick={() => setPapar(null)}>
          Nanti
        </button>
      </div>
    </aside>
  );
}
