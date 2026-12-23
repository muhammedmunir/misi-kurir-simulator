import { formatRinggit } from "@/lib/utils";
import { useGameStateStore } from "@/store/gamestate";
import { TAHAP_GUDANG, bezaGudang, nomborTahap } from "./naik-gudang";

export function GudangNaik() {
  const tahap = useGameStateStore((s) => nomborTahap(s.player));
  const money = useGameStateStore((s) => s.player?.money ?? 0);
  return (
    <ul className="wh-list">
      {TAHAP_GUDANG.slice(1).map((t, i) => {
        const nombor = i + 1;
        const siap = tahap >= nombor;
        const giliran = tahap === i;
        return (
          <li className="wh-row" key={t.nama}>
            <div className="wh-row__info">
              <span className="wh-row__dest">
                {nombor}. {t.nama}
              </span>
              {bezaGudang(TAHAP_GUDANG[i], t).map((b) => (
                <span className="wh-row__meta" key={b}>
                  {b}
                </span>
              ))}
              {!siap && (
                <span className="wh-row__meta">
                  {formatRinggit(t.harga)}
                  {giliran && money < t.harga && ` · Kurang ${formatRinggit(t.harga - money)}`}
                </span>
              )}
            </div>
            {siap ? (
              <span className="wh-row__tag wh-row__tag--siap">Dipasang</span>
            ) : (
              <button
                type="button"
                className="wh-btn wh-btn--terang"
                aria-label={`Pasang ${t.nama}`}
                disabled={!giliran || money < t.harga}
                onClick={() => useGameStateStore.getState().naikGudang()}
              >
                {giliran ? "Pasang" : `Selepas tahap ${i}`}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
