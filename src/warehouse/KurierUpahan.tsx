import { CIRI, ciriCawangan, kunciCiri } from "@/career/ciri";
import { CALON, CAWANGAN, KEADAAN_MIN, YURAN_AMBIL, calonOleh, hasilBiasa, tempatKurier } from "@/career/pasukan";
import { ambilKurier, bukaCawangan, lepasKurier, tukarKenderaanKurier } from "@/career/urus-pasukan";
import { formatRinggit } from "@/lib/utils";
import { useGameStateStore } from "@/store/gamestate";
import { modelOf } from "@/vehicles/catalog";
import { useState } from "react";
import { nomborTahap } from "./naik-gudang";

export function KurierUpahan() {
  const tahap = useGameStateStore((s) => nomborTahap(s.player));
  const money = useGameStateStore((s) => s.player?.money ?? 0);
  const pasukan = useGameStateStore((s) => s.career.pasukan);
  const vehicles = useGameStateStore((s) => s.vehicles);
  const dipandu = useGameStateStore((s) => s.activeVehicleId);
  const [pilihan, setPilihan] = useState<Record<string, string>>({});
  const kurier = pasukan?.kurier ?? [];
  const cawangan = pasukan?.cawangan ?? 0;
  const tempat = tempatKurier(tahap, cawangan);
  const milik = vehicles.filter((v) => v.owned);
  const lapang = milik.filter((v) => !kurier.some((k) => k.kenderaan === v.id));
  // Kenderaan yang sedang dipandu ditawarkan paling akhir: kurier itu bercuti selagi pemain memakainya.
  const cadangan = [...lapang].sort((a, b) => Number(a.id === dipandu) - Number(b.id === dipandu));
  const lepas = CAWANGAN[cawangan];
  const kunci = useGameStateStore((s) => kunciCiri(s.player, "kurier"));
  const kunciBuka = useGameStateStore((s) => kunciCiri(s.player, ciriCawangan(cawangan)));

  return (
    <section className="pasukan" aria-labelledby="pasukan-tajuk">
      <h3 id="pasukan-tajuk">Kurier upahan</h3>
      {kunci ? (
        <p className="wh-panel__note">
          Dibuka pada Lv.{CIRI.kurier.level}. Kurier upahan bekerja dengan kenderaan yang anda tidak pandu.
        </p>
      ) : tempat === 0 ? (
        <p className="wh-panel__note">
          Pasang Rak dinding dahulu. Setiap tahap gudang memberi tempat untuk seorang kurier.
        </p>
      ) : (
        <>
          <p className="wh-panel__note">
            {kurier.length} daripada {tempat} tempat diisi. Kurier memakai kenderaan yang anda tidak pandu. Hasil tolak
            gaji masuk pada pukul 9 malam.
          </p>
          <ul className="wh-list">
            {kurier.map((t) => {
              const k = calonOleh(t.id);
              const v = vehicles.find((x) => x.id === t.kenderaan);
              if (!k || !v) return null;
              const masalah =
                v.id === dipandu
                  ? "Bercuti selagi anda memandu kenderaan ini"
                  : v.condition < KEADAAN_MIN
                    ? `Kenderaan ${Math.round(v.condition)}%, perlu diservis di bengkel`
                    : null;
              return (
                <li className="wh-row" key={k.id}>
                  <div className="wh-row__info">
                    <span className="wh-row__dest">{k.nama}</span>
                    <span className="wh-row__meta">
                      {masalah ?? `Untung kira-kira ${formatRinggit(hasilBiasa(k, v.id) - k.gaji)} sehari`}
                    </span>
                    <label className="pasukan__pilih">
                      Kenderaan
                      <select value={v.id} onChange={(e) => tukarKenderaanKurier(k.id, e.target.value)}>
                        {[v, ...lapang].map((x) => (
                          <option key={x.id} value={x.id}>
                            {modelOf(x.id)?.name ?? x.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <button
                    type="button"
                    className="wh-btn"
                    aria-label={`Lepaskan ${k.nama}`}
                    onClick={() => lepasKurier(k.id)}
                  >
                    Lepaskan
                  </button>
                </li>
              );
            })}
            {kurier.length < tempat &&
              CALON.filter((k) => !kurier.some((t) => t.id === k.id)).map((k) => {
                const id = cadangan.some((v) => v.id === pilihan[k.id]) ? pilihan[k.id] : cadangan[0]?.id;
                return (
                  <li className="wh-row" key={k.id}>
                    <div className="wh-row__info">
                      <span className="wh-row__dest">{k.nama}</span>
                      <span className="wh-row__meta">{k.sifat}</span>
                      <span className="wh-row__meta">Gaji {formatRinggit(k.gaji)} sehari</span>
                      {id ? (
                        <label className="pasukan__pilih">
                          Kenderaan
                          <select value={id} onChange={(e) => setPilihan({ ...pilihan, [k.id]: e.target.value })}>
                            {cadangan.map((v) => (
                              <option key={v.id} value={v.id}>
                                {modelOf(v.id)?.name ?? v.name}
                              </option>
                            ))}
                          </select>
                        </label>
                      ) : (
                        <span className="wh-row__meta">Beli kenderaan lain di Pengedar dahulu</span>
                      )}
                    </div>
                    <button
                      type="button"
                      className="wh-btn wh-btn--terang"
                      aria-label={`Ambil ${k.nama}, yuran ${formatRinggit(YURAN_AMBIL)}`}
                      disabled={!id || money < YURAN_AMBIL}
                      onClick={() => id && ambilKurier(k.id, id)}
                    >
                      Ambil · {formatRinggit(YURAN_AMBIL)}
                    </button>
                  </li>
                );
              })}
          </ul>
        </>
      )}
      {tahap >= 3 && lepas && (
        <div className="wh-row">
          <div className="wh-row__info">
            <span className="wh-row__dest">{lepas.nama}</span>
            <span className="wh-row__meta">
              Satu tempat kurier lagi. {formatRinggit(lepas.harga)}
              {!kunciBuka && money < lepas.harga && ` · Kurang ${formatRinggit(lepas.harga - money)}`}
            </span>
          </div>
          <button
            type="button"
            className="wh-btn wh-btn--terang"
            aria-label={`${kunciBuka ?? "Buka"} ${lepas.nama}`}
            disabled={kunciBuka !== null || money < lepas.harga}
            onClick={() => bukaCawangan()}
          >
            {kunciBuka ?? "Buka"}
          </button>
        </div>
      )}
    </section>
  );
}
