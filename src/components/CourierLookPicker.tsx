import {
  type BajuKhas,
  COURIER_COLORS,
  COURIER_MODELS,
  type CorakBaju,
  type CourierLook,
  GAYA_MULA,
  type Gaya,
  JANGGUT,
  KULIT,
  RAMBUT,
  courierLookOf,
  lookCode,
  rupaRawak,
  ubahGaya,
  ubahModel,
  warnaUntuk,
} from "@/data/courier-look";
import { alamatGambar } from "@/lib/gambar-sedia";
import { pusingan } from "@/store/pentas";
import { type CSSProperties, type KeyboardEvent, type ReactNode, useEffect, useId, useState } from "react";
import { RUPA_BAHARU } from "./3d/rupa";
import { warnaRambut } from "./3d/warna-gaya";
import "./courier-look.css";

/** Permainan baharu bermula dengan rupa ini, jadi pemain boleh terus menekan "Mula Misi". */
export const LOOK_MULA = lookCode({ model: "lelaki", color: "biru", gaya: GAYA_MULA.lelaki });

const LABEL = { lelaki: "Lelaki", perempuan: "Perempuan", biru: "Biru", hijau: "Hijau", merah: "Merah" };
export const NAMA_KULIT: Record<Gaya["kulit"], string> = {
  cerah: "Cerah",
  langsat: "Kuning langsat",
  sawo: "Sawo matang",
  coklat: "Coklat",
  gelap: "Coklat gelap",
  hitam: "Hitam manis",
};
export const NAMA_RAMBUT: Record<Gaya["rambut"], string> = {
  kemas: "Kemas",
  cepak: "Cepak",
  pacak: "Pacak",
  tegak: "Berus",
  jambul: "Jambul",
  lepas: "Lepas",
  bob: "Bob",
  sanggul: "Sanggul",
  poni: "Poni",
  ekor: "Ekor kuda",
  tudung: "Tudung",
};
export const NAMA_JANGGUT: Record<Gaya["janggut"], string> = {
  tiada: "Tiada",
  misai: "Misai",
  goti: "Sejemput",
  penuh: "Penuh",
  sisi: "Jambang",
};
export const NAMA_WARNA: Record<Gaya["warna"], string> = {
  hitam: "Hitam",
  perang: "Perang gelap",
  coklat: "Coklat",
  kelabu: "Kelabu",
  biru: "Biru",
  krim: "Krim",
  merah: "Merah",
  hijau: "Hijau",
  ungu: "Ungu",
};

export const NAMA_BAJU: Record<BajuKhas | CourierLook["color"], string> = {
  biru: "Biru",
  hijau: "Hijau",
  merah: "Merah",
  kuning: "Kuning",
  jingga: "Jingga",
  ungu: "Ungu",
  kelabu: "Kelabu",
  hitam: "Hitam",
  putih: "Putih",
};
export const NAMA_CORAK: Record<CorakBaju, string> = { polos: "Polos", jalur: "Jalur", petak: "Petak", batik: "Batik" };

export function lookLabel(value?: string): string {
  const { model, color, gaya } = courierLookOf(value);
  const baju = gaya?.baju ? `baju ${NAMA_BAJU[gaya.baju].toLowerCase()}` : `seragam ${LABEL[color].toLowerCase()}`;
  const asas = `${LABEL[model]}, ${baju}${gaya?.corak ? ` corak ${NAMA_CORAK[gaya.corak].toLowerCase()}` : ""}`;
  if (!gaya) return asas;
  const warna = NAMA_WARNA[gaya.warna].toLowerCase();
  return [
    asas,
    gaya.rambut === "tudung" ? `tudung ${warna}` : `rambut ${NAMA_RAMBUT[gaya.rambut].toLowerCase()} ${warna}`,
    ...(gaya.janggut === "tiada"
      ? []
      : [{ misai: "misai", goti: "janggut sejemput", penuh: "janggut penuh", sisi: "jambang" }[gaya.janggut]]),
    ...(gaya.kaca ? ["bercermin mata"] : []),
  ].join(", ");
}

const TAB = ["badan", "rambut", "muka"] as const;
type Tab = (typeof TAB)[number];

/** Lajur pertama seragam: tiga lelaki, kemudian tiga perempuan. */
const mula = (model: CourierLook["model"]) => (model === "perempuan" ? 3 : 0);

const hex = (n: number) => `#${n.toString(16).padStart(6, "0")}`;

/** Baris dalam helaian gambar 6 × 7, dirakam daripada model kurier yang sebenar. */
export const BARIS = {
  rambut: { lelaki: 0, perempuan: 1 },
  muka: 2,
  seragam: 3,
  kulit: { lelaki: 4, perempuan: 5 },
  kaca: 6,
};

/** Satu petak daripada helaian itu. */
export function Ikon({ lajur, baris }: { lajur: number; baris: number }) {
  return (
    <span
      aria-hidden="true"
      className="look-ikon"
      style={{
        backgroundImage: `url("${alamatGambar(`/aset/kepala/ikon-${RUPA_BAHARU ? "baharu" : "asas"}.webp`)}")`,
        backgroundPosition: `${lajur * 20}% ${(baris * 100) / 6}%`,
      }}
    />
  );
}

export const Warna = ({ nilai }: { nilai: number }) => (
  <span aria-hidden="true" className="look-warna" style={{ "--warna": hex(nilai) } as CSSProperties} />
);

interface PropPilihan<X extends string> {
  kunci: string;
  label: string;
  options: readonly X[];
  kini: X | undefined;
  nama: Record<X, string>;
  pilih: (x: X) => void;
  rupa: "warna" | "ikon";
  hias: (x: X) => ReactNode;
  sorok?: boolean;
  /** Harga atau pemilikan di bawah pilihan, dalam kedai sahaja. */
  nota?: (x: X) => string;
}

/** Satu baris pilihan bergambar: radio asli untuk papan kekunci dan pembaca skrin. */
export function PilihanRupa<X extends string>(p: PropPilihan<X>) {
  const id = useId();
  const { rupa, nama, options, nota, sorok = rupa === "warna" } = p;
  return (
    <fieldset className={`look-options look-options--${p.kunci}`} role="radiogroup" aria-labelledby={id}>
      <legend>
        <span id={id}>{p.label}</span>
      </legend>
      <div
        className={`look-options__row look-options__row--${rupa}`}
        style={{ "--bilangan": options.length } as CSSProperties}
      >
        {options.map((option) => (
          <label key={option} className={`look-choice look-choice--${rupa}`} title={sorok ? nama[option] : undefined}>
            <input
              type="radio"
              name={`${id}-pilih`}
              value={option}
              checked={p.kini === option}
              onChange={() => p.pilih(option)}
            />
            {p.hias(option)}
            <span className={sorok ? "look-choice__sorok" : undefined}>{nama[option]}</span>
            {nota && <span className="look-choice__nota">{nota(option)}</span>}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/**
 * Pilihan rupa kurier. `onDekat` diberitahu apabila pemain memilih rambut atau muka, supaya kamera boleh mendekat.
 */
export function CourierLookPicker({
  value,
  onChange,
  onDekat,
}: { value?: string; onChange: (code: string) => void; onDekat?: (dekat: boolean) => void }) {
  const id = useId();
  const [tab, setTab] = useState<Tab>("badan");
  const look = courierLookOf(value ?? LOOK_MULA);
  const { model, gaya } = look;
  const tukar = (baharu: CourierLook) => onChange(lookCode(baharu));
  const dekat = tab !== "badan";
  useEffect(() => onDekat?.(dekat), [dekat, onDekat]);

  const group = <X extends string>(
    key: string,
    label: string,
    options: readonly X[],
    kini: X | undefined,
    nama: Record<X, string>,
    pilih: (x: X) => void,
    gaya: Pick<Parameters<typeof PilihanRupa<X>>[0], "rupa" | "hias" | "sorok">,
  ) => <PilihanRupa key={key} kunci={key} {...{ label, options, kini, nama, pilih }} {...gaya} />;

  function pindahTab(e: KeyboardEvent) {
    const arah = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!arah) return;
    e.preventDefault();
    const baharu = TAB[(TAB.indexOf(tab) + arah + TAB.length) % TAB.length];
    setTab(baharu);
    document.getElementById(`${id}-tab-${baharu}`)?.focus();
  }

  return (
    <div className="look-picker">
      <div className="look-tab">
        <div className="look-tab__senarai" role="tablist" aria-label="Bahagian rupa">
          {TAB.map((t) => (
            <button
              key={t}
              id={`${id}-tab-${t}`}
              type="button"
              role="tab"
              aria-selected={tab === t}
              aria-controls={`${id}-panel`}
              tabIndex={tab === t ? 0 : -1}
              onClick={() => setTab(t)}
              onKeyDown={pindahTab}
            >
              {{ badan: "Badan", rambut: "Rambut", muka: "Muka" }[t]}
            </button>
          ))}
        </div>
        <div className="look-tab__alat">
          <button type="button" className="look-alat" onClick={() => tukar(rupaRawak())}>
            Cuba rupa lain
          </button>
          <button
            type="button"
            className="look-alat"
            onClick={() => {
              pusingan.sasar += Math.PI / 2;
            }}
          >
            Pusing
          </button>
        </div>
      </div>
      <div className="look-panel" id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-tab-${tab}`}>
        {tab === "badan" && (
          <>
            {group("model", "Watak", COURIER_MODELS, model, LABEL, (m) => m !== model && tukar(ubahModel(look, m)), {
              rupa: "ikon",
              hias: (m) => <Ikon lajur={COURIER_COLORS.indexOf(look.color) + mula(m)} baris={BARIS.seragam} />,
            })}
            {group("color", "Warna seragam", COURIER_COLORS, look.color, LABEL, (color) => tukar({ ...look, color }), {
              rupa: "ikon",
              hias: (c) => <Ikon lajur={COURIER_COLORS.indexOf(c) + mula(model)} baris={BARIS.seragam} />,
            })}
            {group(
              "kulit",
              "Warna kulit",
              KULIT,
              gaya?.kulit,
              NAMA_KULIT,
              (kulit) => tukar(ubahGaya(look, { kulit })),
              {
                rupa: "ikon",
                sorok: true,
                hias: (k) => <Ikon lajur={KULIT.indexOf(k)} baris={BARIS.kulit[model]} />,
              },
            )}
          </>
        )}
        {tab === "rambut" && (
          <>
            {group(
              "rambut",
              "Gaya rambut",
              RAMBUT[model] as readonly Gaya["rambut"][],
              gaya?.rambut,
              NAMA_RAMBUT,
              (rambut) => tukar(ubahGaya(look, { rambut })),
              {
                rupa: "ikon",
                hias: (r) => (
                  <Ikon lajur={(RAMBUT[model] as readonly string[]).indexOf(r)} baris={BARIS.rambut[model]} />
                ),
              },
            )}
            {group(
              "warna",
              gaya?.rambut === "tudung" ? "Warna tudung" : "Warna rambut",
              warnaUntuk((gaya ?? GAYA_MULA[model]).rambut),
              gaya?.warna,
              NAMA_WARNA,
              (warna) => tukar(ubahGaya(look, { warna })),
              {
                rupa: "warna",
                hias: (warna) => <Warna nilai={warnaRambut({ rambut: (gaya ?? GAYA_MULA[model]).rambut, warna })} />,
              },
            )}
          </>
        )}
        {tab === "muka" && (
          <>
            {model === "lelaki" &&
              group(
                "janggut",
                "Misai dan janggut",
                JANGGUT,
                gaya?.janggut,
                NAMA_JANGGUT,
                (janggut) => tukar(ubahGaya(look, { janggut })),
                { rupa: "ikon", hias: (j) => <Ikon lajur={JANGGUT.indexOf(j)} baris={BARIS.muka} /> },
              )}
            {group(
              "kaca",
              "Cermin mata",
              ["tanpa", "pakai"] as const,
              gaya && (gaya.kaca ? "pakai" : "tanpa"),
              { tanpa: "Tanpa cermin mata", pakai: "Pakai cermin mata" },
              (k) => tukar(ubahGaya(look, { kaca: k === "pakai" })),
              {
                rupa: "ikon",
                hias: (k) => (
                  <Ikon lajur={(k === "pakai" ? 1 : 0) + (model === "perempuan" ? 2 : 0)} baris={BARIS.kaca} />
                ),
              },
            )}
          </>
        )}
      </div>
    </div>
  );
}
