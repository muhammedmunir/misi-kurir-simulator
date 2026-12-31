import { adaBandar, namaBandar, pilihBandar, tanyaBandar, useBandar } from "@/bandar/bandar";
import { SOLO_START } from "@/components/3d/player/new-game-start";
import { restoreWorld } from "@/components/3d/player/world-state";
import {
  RUPA_BAHARU,
  type Rupa,
  TELEFON,
  bacaPeranti,
  bacaPilihanRupa,
  sebabRingan,
  simpanPilihanRupa,
} from "@/components/3d/rupa";
import { BAHASA, tukarBahasa } from "@/lib/bahasa";
import { bolehGetar } from "@/lib/getar";
import { caraPasang, pasang, sudahDipasang, usePasang } from "@/lib/luar-talian";
import { onlineUrl, padamKemajuanOnline } from "@/lib/online-client";
import { adaIdentiti, terpautGoogle } from "@/lib/online-identity";
import { PORTAL } from "@/lib/portal";
import { saveBackends } from "@/save/backend";
import { saveNow } from "@/save/save-game";
import { diambilTabLain } from "@/save/tab";
import { useDeliveryStore } from "@/store/delivery";
import { useSceneStore } from "@/store/game";
import { useGameStateStore } from "@/store/gamestate";
import { lupakanAsal, turunPentas, usePentas } from "@/store/pentas";
import { ulangTutorial, useTutorial } from "@/tutorial/simpanan";
import { Scene } from "@/types/scene";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Helaian } from "./Helaian";
import { AmaranRealistik, PanduanGrafik } from "./PanduanGrafik";
import { Pautan, PautanSokongan } from "./Pautan";

function Suis({
  label,
  nota,
  value,
  onChange,
}: { label: string; nota?: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="tetap">
      <span>
        {label}
        {nota && <small>{nota}</small>}
      </span>
      <button type="button" className="suis" aria-label={label} aria-pressed={value} onClick={() => onChange(!value)}>
        <span aria-hidden="true">Tutup</span>
        <span aria-hidden="true">Buka</span>
      </button>
    </div>
  );
}

function Pilih<K extends string>({
  label,
  nota,
  value,
  options,
  onChange,
}: {
  label: string;
  nota?: string;
  value: K;
  options: { value: K; label: string }[];
  onChange: (v: K) => void;
}) {
  return (
    <label className="tetap">
      <span>
        {label}
        {nota && <small>{nota}</small>}
      </span>
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value as K)}>
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </label>
  );
}

const Bahagian = ({ tajuk, children }: { tajuk: string; children: ReactNode }) => (
  <section className="tetap__bahagian">
    <h3>{tajuk}</h3>
    {children}
  </section>
);

/** Padam simpanan dan permainan dalam memori. Tetapan audio dan paparan milik peranti kekal. */
async function padamPermainan() {
  await saveBackends.current.clear();
  lupakanAsal();
  useGameStateStore.getState().resetGame();
  useDeliveryStore.getState().reset();
  if (!usePentas.getState().aktif) restoreWorld(SOLO_START);
}

const NOTA_AUTOMATIK = {
  perisian: "Automatik memilih Ringan kerana pelayar ini tidak memakai kad grafik.",
  telefon: "Automatik memilih Ringan supaya permainan lancar pada telefon ini.",
  lambat: "Automatik memilih Ringan kerana Realistik tersekat kali terakhir dicuba.",
};

/** Pilihan yang berkuat kuasa pada halaman ini; dibaca sebelum pemain sempat menukarnya. */
const PILIHAN_ASAL = bacaPilihanRupa();

/** Rupa dunia hanya berubah semasa halaman dimuat, jadi permainan disimpan dahulu. */
function PilihRupa() {
  const [pilihan, setPilihan] = useState(bacaPilihanRupa);
  const [ralat, setRalat] = useState(false);
  const [sebab] = useState(() => sebabRingan(bacaPeranti()));
  const [dialog, setDialog] = useState<"amaran" | "panduan" | null>(null);
  function pilih(baharu: Rupa | null) {
    setPilihan(baharu);
    simpanPilihanRupa(baharu);
  }
  async function muatSemula() {
    // Kedudukan sebenar pemain dipulangkan daripada pentas menu sebelum disimpan.
    turunPentas();
    // Simpanan milik tab lain tidak ditulis; muat semula mengambil kemajuan terkininya.
    const perluSimpan = useGameStateStore.getState().player && !diambilTabLain();
    if (perluSimpan && !(await saveNow(saveBackends.current, Date.now(), true))) return setRalat(true);
    const alamat = new URL(window.location.href);
    alamat.searchParams.delete("rupa");
    window.location.replace(alamat);
  }
  return (
    <>
      <Pilih<Rupa | "auto">
        label="Rupa dunia"
        nota={sebab ? NOTA_AUTOMATIK[sebab] : "Automatik memilih Realistik pada peranti ini."}
        value={pilihan ?? "auto"}
        options={[
          { value: "auto", label: "Automatik" },
          { value: "baharu", label: "Realistik" },
          { value: "asas", label: "Ringan" },
        ]}
        onChange={(v) => {
          if (v === "baharu" && sebab) setDialog("amaran");
          else pilih(v === "auto" ? null : v);
        }}
      />
      {!TELEFON && (
        <div className="tetap">
          <span>
            Kad grafik
            <small>Permainan lebih lancar apabila pelayar memakainya.</small>
          </span>
          <button type="button" className="wh-btn" onClick={() => setDialog("panduan")}>
            Cara hidupkan
          </button>
        </div>
      )}
      {dialog === "amaran" && sebab && (
        <AmaranRealistik
          sebab={sebab}
          onBatal={() => setDialog(null)}
          onPanduan={() => setDialog("panduan")}
          onTerus={() => {
            pilih("baharu");
            setDialog(null);
          }}
        />
      )}
      {dialog === "panduan" && <PanduanGrafik onTutup={() => setDialog(null)} />}
      {pilihan !== PILIHAN_ASAL && (
        <div className="tetap">
          <span>
            Muat semula untuk menukar rupa
            <small>
              {ralat
                ? "Permainan tidak dapat disimpan, jadi halaman belum dimuat semula."
                : pilihan === "baharu"
                  ? "Permainan disimpan dahulu. Realistik memerlukan kad grafik yang baik."
                  : "Permainan disimpan dahulu."}
            </small>
          </span>
          <button type="button" className="wh-btn" onClick={muatSemula}>
            Muat semula
          </button>
        </div>
      )}
    </>
  );
}

function TanyaPadam({
  tajuk,
  isi,
  onBatal,
  onPadam,
}: { tajuk: string; isi: string; onBatal: () => void; onPadam: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const batal = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!dialog.current || dialog.current.open) return;
    dialog.current.showModal();
    batal.current?.focus();
  }, []);
  return createPortal(
    <dialog
      ref={dialog}
      className="replace-confirm"
      role="alertdialog"
      aria-labelledby="padam-tajuk"
      aria-describedby="padam-isi"
      onClose={onBatal}
    >
      <h2 id="padam-tajuk">{tajuk}</h2>
      <p id="padam-isi">{isi}</p>
      <div className="replace-confirm__actions">
        <button ref={batal} type="button" className="wh-btn" onClick={onBatal}>
          Batal
        </button>
        <button type="button" className="wh-btn wh-btn--bahaya" onClick={onPadam}>
          Padam
        </button>
      </div>
    </dialog>,
    document.body,
  );
}

function PadamData() {
  const adaMemori = useGameStateStore((s) => s.player !== null);
  const [ada, setAda] = useState(adaMemori);
  const [tanya, setTanya] = useState(false);
  const [mesej, setMesej] = useState("");
  useEffect(() => {
    let hidup = true;
    saveBackends.current.read().then(
      (d) => hidup && setAda((a) => a || d != null),
      () => {},
    );
    return () => {
      hidup = false;
    };
  }, []);
  return (
    <>
      <div className="tetap">
        <span>
          Data permainan
          <small>
            {ada
              ? "Kurier, wang, kenderaan dan kemajuan pada peranti ini."
              : "Tiada permainan disimpan pada peranti ini."}
          </small>
        </span>
        <button
          type="button"
          className="wh-btn wh-btn--bahaya"
          aria-label="Padam data permainan"
          disabled={!ada}
          onClick={() => setTanya(true)}
        >
          Padam
        </button>
      </div>
      {mesej && <output className="wh-panel__msg">{mesej}</output>}
      {tanya && (
        <TanyaPadam
          tajuk="Padam permainan ini?"
          isi={
            terpautGoogle()
              ? "Permainan pada peranti ini akan hilang. Simpanan Google anda kekal dan akan dibuka semula di menu; untuk membuangnya juga, padam kemajuan online."
              : adaIdentiti()
                ? "Permainan pada peranti ini akan hilang. Tahap, wang dan kenderaan main bersama kekal; untuk membuangnya juga, padam kemajuan online."
                : "Kurier, wang, kenderaan dan kemajuan akan hilang. Ini tidak boleh dibatalkan."
          }
          onBatal={() => setTanya(false)}
          onPadam={() => {
            setTanya(false);
            padamPermainan().then(
              () => {
                setAda(false);
                setMesej("Data permainan dipadam.");
              },
              () => setMesej("Data tidak dapat dipadam. Tutup tab permainan lain dan cuba lagi."),
            );
          }}
        />
      )}
    </>
  );
}

/** Rekod pada pelayan; hanya muncul apabila peranti ini pernah bermain online. */
function PadamOnline() {
  const [ada, setAda] = useState(adaIdentiti);
  const [tanya, setTanya] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const [mesej, setMesej] = useState("");
  if (!onlineUrl() || (!ada && !mesej)) return null;
  return (
    <>
      <div className="tetap">
        <span>
          Kemajuan online
          <small>
            Simpanan Google, wang, tahap, kenderaan, kod pemulihan dan nama anda pada papan pendahulu. Permainan pada
            peranti ini tidak terjejas.
          </small>
        </span>
        <button
          type="button"
          className="wh-btn wh-btn--bahaya"
          aria-label="Padam kemajuan online"
          disabled={!ada || sibuk}
          onClick={() => {
            setMesej("");
            setTanya(true);
          }}
        >
          {sibuk ? "Memadam…" : "Padam"}
        </button>
      </div>
      {mesej && <output className="wh-panel__msg">{mesej}</output>}
      {tanya && (
        <TanyaPadam
          tajuk="Padam kemajuan online?"
          isi="Rekod anda pada pelayan akan hilang dan kod pemulihan tidak lagi berfungsi. Ini tidak boleh dibatalkan."
          onBatal={() => setTanya(false)}
          onPadam={async () => {
            setTanya(false);
            setSibuk(true);
            const ralat = await padamKemajuanOnline();
            setSibuk(false);
            setAda(adaIdentiti());
            setMesej(ralat ?? "Kemajuan online dipadam daripada pelayan.");
          }}
        />
      )}
    </>
  );
}

function UlangTutorial() {
  const menunggu = useTutorial((s) => s.ulang);
  return (
    <div className="tetap">
      <span>
        Tutorial
        <small>
          {menunggu
            ? "Tutorial bermula apabila anda menyambung permainan solo."
            : "Terangkan semula penghantaran pertama, langkah demi langkah."}
        </small>
      </span>
      <button type="button" className="wh-btn" disabled={menunggu} onClick={ulangTutorial}>
        Ulang tutorial
      </button>
    </div>
  );
}

/** Hanya muncul apabila pelayar ini boleh memasang permainan. */
function PasangPermainan() {
  const { peristiwa, keadaan } = usePasang();
  const cara = caraPasang(navigator.userAgent, navigator.maxTouchPoints, sudahDipasang());
  if (PORTAL || (!peristiwa && !cara && keadaan === "belum")) return null;
  const nota =
    keadaan === "memasang"
      ? "Telefon sedang memasang. Tunggu hingga ikon Misi Kurir muncul pada skrin utama, kemudian buka ikon itu."
      : keadaan === "siap"
        ? "Sudah dipasang. Ikon Misi Kurir muncul pada skrin utama sebentar lagi. Jika tiada, cari dalam senarai aplikasi telefon."
        : `${peristiwa ? "Buka terus dari skrin utama." : (cara ?? "Muat semula halaman untuk mencuba lagi.")} Permainan solo boleh dimainkan tanpa internet.`;
  return (
    <div className="tetap">
      <span>
        Pasang permainan
        <small aria-live="polite">{nota}</small>
      </span>
      {peristiwa && (
        <button type="button" className="wh-btn" onClick={() => void pasang()}>
          Pasang
        </button>
      )}
    </div>
  );
}

/** Pemain lain muncul dalam permainan yang sama; mematikannya tidak mengubah kemajuan. */
function BandarAwam() {
  const pilihan = useBandar((s) => s.pilihan);
  if (!adaBandar()) return null;
  return (
    <Bahagian tajuk="Bandar">
      <Suis
        label="Bandar awam"
        nota="Pemain lain muncul di jalan dan nampak nama samaran anda. Kemajuan anda tidak berubah."
        value={pilihan === "awam"}
        onChange={(v) => {
          if (!v) pilihBandar("sendiri");
          else if (namaBandar() && pilihan) pilihBandar("awam");
          else void tanyaBandar(useGameStateStore.getState().player?.name, true);
        }}
      />
    </Bahagian>
  );
}

export function SettingsPanel() {
  const navigate = useSceneStore((s) => s.navigate);
  const settings = useGameStateStore((s) => s.settings);
  const updateSetting = useGameStateStore((s) => s.updateSetting);

  return (
    <Helaian tajuk="Tetapan" onKembali={() => navigate(Scene.MENU)}>
      <Bahagian tajuk="Umum">
        <Pilih
          label="Bahasa / Language"
          value={BAHASA}
          options={[
            { value: "ms", label: "Bahasa Melayu" },
            { value: "en", label: "English" },
          ]}
          onChange={tukarBahasa}
        />
      </Bahagian>
      <Bahagian tajuk="Audio">
        <Suis label="Bunyi" value={settings.soundEnabled} onChange={(v) => updateSetting("soundEnabled", v)} />
        {(
          [
            ["masterVolume", "Isipadu utama"],
            ["musicVolume", "Muzik"],
            ["sfxVolume", "Kesan bunyi"],
          ] as const
        ).map(([key, label]) => {
          const value = Math.round((settings[key] ?? 0.8) * 100);
          return (
            <label key={key} className="volume-control">
              <span>{label}</span>
              <input
                type="range"
                aria-label={label}
                min={0}
                max={100}
                value={value}
                disabled={!settings.soundEnabled}
                onChange={(e) => updateSetting(key, Number(e.target.value) / 100)}
              />
              <span>{value}%</span>
            </label>
          );
        })}
      </Bahagian>

      <Bahagian tajuk="Paparan">
        <PilihRupa />
        <Pilih
          label="Kualiti grafik"
          value={settings.graphicsPreset}
          options={[
            { value: "low", label: "Rendah" },
            { value: "medium", label: RUPA_BAHARU ? "Automatik" : "Sederhana" },
            { value: "high", label: "Tinggi" },
          ]}
          onChange={(v) => updateSetting("graphicsPreset", v)}
        />
        {!window.matchMedia?.("(pointer: coarse)").matches && (
          <Suis
            label="Pendar lampu malam"
            value={settings.bloom !== false}
            onChange={(v) => updateSetting("bloom", v)}
          />
        )}
        {TELEFON && RUPA_BAHARU && (
          <Suis
            label="Tepi licin"
            nota="Garisan kurang bergerigi, tetapi permainan perlahan sedikit."
            value={settings.tepiLicin === true}
            onChange={(v) => updateSetting("tepiLicin", v)}
          />
        )}
        <Pilih
          label="Saiz teks"
          value={String(settings.fontScale)}
          options={[
            { value: "1", label: "Biasa" },
            { value: "1.25", label: "Besar" },
            { value: "1.5", label: "Sangat besar" },
          ]}
          onChange={(v) => updateSetting("fontScale", Number(v) as 1 | 1.25 | 1.5)}
        />
      </Bahagian>

      <BandarAwam />

      <Bahagian tajuk="Bantuan">
        <Pilih
          label="Anak panah di jalan"
          nota="Auto menunjukkannya untuk 10 penghantaran pertama. Untuk permainan bersendirian."
          value={settings.anakPanah ?? "auto"}
          options={[
            { value: "auto", label: "Auto" },
            { value: "sentiasa", label: "Sentiasa" },
            { value: "tutup", label: "Tutup" },
          ]}
          onChange={(v) => updateSetting("anakPanah", v)}
        />
        <UlangTutorial />
        <PasangPermainan />
      </Bahagian>

      <Bahagian tajuk="Kebolehcapaian">
        <Suis
          label="Warna mesra buta warna"
          nota="Hijau dan merah pada peta dan status menjadi biru dan jingga."
          value={settings.colorblindMode}
          onChange={(v) => updateSetting("colorblindMode", v)}
        />
        <Suis
          label="Kontras tinggi"
          nota="Panel legap, teks putih dan garis tepi lebih jelas."
          value={settings.highContrast}
          onChange={(v) => updateSetting("highContrast", v)}
        />
        <Suis
          label="Kurangkan pergerakan"
          nota="Mematikan ayunan kamera, animasi panel dan titisan hujan."
          value={settings.reducedMotion}
          onChange={(v) => updateSetting("reducedMotion", v)}
        />
        {bolehGetar() && (
          <Suis
            label="Getaran telefon"
            nota="Semasa melanggar, menyerah parsel dan mengutip COD."
            value={settings.getaran !== false}
            onChange={(v) => updateSetting("getaran", v)}
          />
        )}
      </Bahagian>

      <Bahagian tajuk="Data">
        <PadamData />
        <PadamOnline />
      </Bahagian>

      <Bahagian tajuk="Kredit">
        {/* Atribusi wajib CC-BY-4.0 (skuter) dan pengakuan aset lain; lihat THIRD_PARTY_NOTICES.md */}
        <ul className="kredit">
          <li>
            Skuter: "Low Poly Delivery Electric Scooter" oleh ramdom_sp (spartanmelon), berdasarkan karya Neakster,
            Sketchfab, CC BY 4.0
          </li>
          <li>Watak lalai dan animasi: Kenney Mini Characters (CC0)</li>
          <li>Pilihan watak lain: Quaternius (CC0) dan Adobe Mixamo (aset tempatan)</li>
          <li>Jalan dan bandar: Kenney (kenney.nl), CC0</li>
        </ul>
        <p className="tetap__pautan">
          <Pautan ke="kredit">Kredit dan lesen penuh</Pautan>
          {!PORTAL && (
            <>
              <Pautan ke="privasi">Dasar Privasi</Pautan>
              <Pautan ke="terma">Terma Penggunaan</Pautan>
            </>
          )}
          <PautanSokongan />
        </p>
      </Bahagian>
    </Helaian>
  );
}
