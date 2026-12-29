import { lookLabel } from "@/components/CourierLookPicker";
import { courierLookOf, lookCode } from "@/data/courier-look";
import { useGameStateStore } from "@/store/gamestate";
import { BILANGAN_SET } from "./barang-rupa";
import "./panel-rupa.css";

/** Almari: set lengkap yang disimpan, dipakai semula di butik atau di bilik sewa tanpa bayaran. */
export function SetRupa({ pilih, bolehSimpan }: { pilih: (kod: string) => void; bolehSimpan: boolean }) {
  const set = useGameStateStore((s) => s.player?.rupa?.set);
  const look = useGameStateStore((s) => s.player?.look);
  const simpanSet = useGameStateStore((s) => s.simpanSet);
  const kini = lookCode(courierLookOf(look));
  return (
    <section className="set-rupa" aria-label="Almari pakaian">
      <h3>Almari pakaian</h3>
      <ul>
        {Array.from({ length: BILANGAN_SET }, (_, i) => {
          const kod = set?.[i] ?? null;
          const nama = `Set ${i + 1}`;
          return (
            // biome-ignore lint/suspicious/noArrayIndexKey: tempat dalam almari tetap.
            <li key={i}>
              <p>
                <strong>{nama}</strong>
                <span className="wh-row__meta">{kod ? lookLabel(kod) : "Kosong"}</span>
              </p>
              <button
                type="button"
                className="wh-btn"
                aria-label={`Simpan rupa sekarang dalam ${nama}`}
                disabled={!bolehSimpan || kod === kini}
                onClick={() => simpanSet(i)}
              >
                {kod ? "Ganti" : "Simpan"}
              </button>
              {kod && (
                <button
                  type="button"
                  className="wh-btn"
                  aria-label={`Pakai ${nama}`}
                  disabled={kod === kini && bolehSimpan}
                  onClick={() => pilih(kod)}
                >
                  Pakai
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
