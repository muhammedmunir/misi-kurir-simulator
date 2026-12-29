import { WARNA_BAJU, warnaRambut } from "@/components/3d/warna-gaya";
import {
  BARIS,
  Ikon,
  NAMA_BAJU,
  NAMA_CORAK,
  NAMA_JANGGUT,
  NAMA_KULIT,
  NAMA_RAMBUT,
  NAMA_WARNA,
} from "@/components/CourierLookPicker";
import { PilihanRupa, Warna } from "@/components/CourierLookPicker";
import {
  BAJU,
  CORAK_BAJU,
  COURIER_COLORS,
  type CourierLook,
  GAYA_MULA,
  type Gaya,
  JANGGUT,
  KULIT,
  RAMBUT,
  WARNA_RAMBUT,
  WARNA_TUDUNG,
  courierLookOf,
  lookCode,
  ubahGaya,
} from "@/data/courier-look";
import { formatRinggit } from "@/lib/utils";
import { Rangka } from "@/malam/Rangka";
import { useGameStateStore } from "@/store/gamestate";
import { usePentas } from "@/store/pentas";
import { type JenisKedaiRupa, KEDAI_RUPA } from "@/world/kedai-rupa";
import { type CSSProperties, useEffect, useState } from "react";
import { SetRupa } from "./SetRupa";
import {
  type BahagianRupa,
  type PilihanBaju,
  bajuDari,
  hargaRupa,
  kosRupa,
  sudahMilikRupa,
  ubahBaju,
} from "./barang-rupa";
import "./panel-rupa.css";

const BAJU_SEMUA: readonly PilihanBaju[] = [...COURIER_COLORS, ...BAJU.filter((b) => b !== "seragam")];
const hex = (n: number) => `#${n.toString(16).padStart(6, "0")}`;

/** Kedai gunting dan butik: kurier di hadapan kamera memakai setiap pilihan, dan bayaran hanya dibuat apabila dibeli. */
export function PanelRupa({ jenis }: { jenis: JenisKedaiRupa }) {
  const kod = useGameStateStore((s) => s.player?.look);
  const rupa = useGameStateStore((s) => s.player?.rupa);
  const money = useGameStateStore((s) => s.player?.money ?? 0);
  const kini = courierLookOf(kod);
  const [cuba, setCuba] = useState<CourierLook>(kini);
  const [mesej, setMesej] = useState("");
  const kodCuba = lookCode(cuba);
  const sama = kodCuba === lookCode(kini);
  useEffect(() => usePentas.setState({ look: sama ? undefined : kodCuba }), [kodCuba, sama]);
  useEffect(() => () => usePentas.setState({ look: undefined }), []);

  const { model } = cuba;
  const gaya: Gaya = cuba.gaya ?? GAYA_MULA[model];
  const tudung = gaya.rambut === "tudung";
  const { harga } = kosRupa(rupa, kini, cuba);
  const tukar = (look: CourierLook) => {
    setCuba(look);
    setMesej("");
  };
  const ubah = (g: Partial<Gaya>) => tukar(ubahGaya(cuba, g));
  const nota = (b: BahagianRupa) => (id: string) => {
    const h = hargaRupa(b, id) ?? 0;
    return h === 0 ? "Percuma" : sudahMilikRupa(rupa, kini, b, id) ? "Milik anda" : formatRinggit(h);
  };

  return (
    <Rangka bengkel tajuk={KEDAI_RUPA[jenis].nama} anak={`Baki ${formatRinggit(money)}`}>
      <output className="wh-panel__msg" data-empty={!mesej}>
        {mesej}
      </output>
      <div className="panel-rupa">
        {jenis === "gunting" ? (
          <>
            <PilihanRupa
              kunci="rambut"
              label={tudung ? "Gaya rambut (menanggalkan tudung)" : "Gaya rambut"}
              options={(RAMBUT[model] as readonly Gaya["rambut"][]).filter((r) => r !== "tudung")}
              kini={gaya.rambut}
              nama={NAMA_RAMBUT}
              pilih={(rambut) => ubah({ rambut })}
              rupa="ikon"
              hias={(r) => <Ikon lajur={(RAMBUT[model] as readonly string[]).indexOf(r)} baris={BARIS.rambut[model]} />}
              nota={nota("rambut")}
            />
            {!tudung && (
              <PilihanRupa
                kunci="warna"
                label="Warna rambut"
                options={WARNA_RAMBUT}
                kini={WARNA_RAMBUT.find((w) => w === gaya.warna)}
                nama={NAMA_WARNA}
                pilih={(warna) => ubah({ warna })}
                rupa="warna"
                hias={(warna) => <Warna nilai={warnaRambut({ rambut: "kemas", warna })} />}
                sorok={false}
                nota={nota("warna")}
              />
            )}
            {model === "lelaki" && (
              <PilihanRupa
                kunci="janggut"
                label="Misai dan janggut"
                options={JANGGUT}
                kini={gaya.janggut}
                nama={NAMA_JANGGUT}
                pilih={(janggut) => ubah({ janggut })}
                rupa="ikon"
                hias={(j) => <Ikon lajur={JANGGUT.indexOf(j)} baris={BARIS.muka} />}
                nota={nota("janggut")}
              />
            )}
            <PilihanRupa
              kunci="kulit"
              label="Warna kulit, percuma"
              options={KULIT}
              kini={cuba.gaya?.kulit}
              nama={NAMA_KULIT}
              pilih={(kulit) => ubah({ kulit })}
              rupa="ikon"
              sorok
              hias={(k) => <Ikon lajur={KULIT.indexOf(k)} baris={BARIS.kulit[model]} />}
            />
          </>
        ) : (
          <>
            <PilihanRupa
              kunci="baju"
              label="Warna baju"
              options={BAJU_SEMUA}
              kini={bajuDari(cuba)}
              nama={NAMA_BAJU}
              pilih={(b) => tukar(ubahBaju(cuba, b))}
              rupa="warna"
              hias={(b) => <Warna nilai={WARNA_BAJU[b]} />}
              sorok={false}
              nota={nota("baju")}
            />
            <PilihanRupa
              kunci="corak"
              label="Corak"
              options={CORAK_BAJU}
              kini={gaya.corak ?? "polos"}
              nama={NAMA_CORAK}
              pilih={(c) => ubah({ corak: c === "polos" ? undefined : c })}
              rupa="warna"
              hias={(c) => (
                <span
                  aria-hidden="true"
                  className="look-warna look-corak"
                  data-corak={c}
                  style={{ "--warna": hex(WARNA_BAJU[bajuDari(cuba)]) } as CSSProperties}
                />
              )}
              sorok={false}
              nota={nota("corak")}
            />
            {model === "perempuan" && (
              <PilihanRupa
                kunci="tudung"
                label={tudung ? "Warna tudung" : "Tudung"}
                options={WARNA_TUDUNG}
                kini={tudung ? WARNA_TUDUNG.find((w) => w === gaya.warna) : undefined}
                nama={NAMA_WARNA}
                pilih={(warna) => ubah({ rambut: "tudung", warna })}
                rupa="warna"
                hias={(warna) => <Warna nilai={warnaRambut({ rambut: "tudung", warna })} />}
                sorok={false}
                nota={nota("tudung")}
              />
            )}
            <PilihanRupa
              kunci="kaca"
              label="Cermin mata"
              options={["tanpa", "pakai"] as const}
              kini={gaya.kaca ? "pakai" : "tanpa"}
              nama={{ tanpa: "Tanpa cermin mata", pakai: "Pakai cermin mata" }}
              pilih={(k) => ubah({ kaca: k === "pakai" })}
              rupa="ikon"
              hias={(k) => (
                <Ikon lajur={(k === "pakai" ? 1 : 0) + (model === "perempuan" ? 2 : 0)} baris={BARIS.kaca} />
              )}
              nota={nota("kaca")}
            />
          </>
        )}
        {jenis === "butik" && <SetRupa pilih={(k) => tukar(courierLookOf(k))} bolehSimpan={sama} />}
        <div className="panel-rupa__bayar">
          {money < harga && <p className="wh-panel__note">Kurang {formatRinggit(harga - money)}</p>}
          <button
            type="button"
            className="wh-btn wh-btn--primary wh-btn--wide"
            disabled={sama || money < harga}
            onClick={() => {
              if (useGameStateStore.getState().pakaiRupa(kodCuba))
                setMesej(harga ? "Dibeli dan dipakai. Ia kekal milik anda." : "Rupa ditukar");
            }}
          >
            {sama ? "Sedang dipakai" : harga ? `Beli dan pakai · ${formatRinggit(harga)}` : "Pakai"}
          </button>
        </div>
      </div>
    </Rangka>
  );
}
