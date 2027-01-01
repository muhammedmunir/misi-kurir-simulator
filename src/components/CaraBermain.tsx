import { shouldShowTouchControls } from "@/components/TouchJoystick";
import { formatRinggit } from "@/lib/utils";
import { VEHICLE_CATALOG } from "@/vehicles/catalog";
import { Kotak } from "./PanduanGrafik";

const SENTUH: readonly [string, string][] = [
  ["Berjalan", "Tolak kayu kawalan di kiri. Seret skrin untuk melihat sekeliling."],
  [
    "Basikal dan motor",
    "Tolak hendal di kiri ke atas untuk jalan, ke sisi untuk belok, ke bawah untuk brek. Tahan pedal kanan untuk laju penuh.",
  ],
  ["Kereta, van dan lori", "Tahan pedal kanan untuk jalan. Leret stereng di kiri untuk belok."],
  ["Butang kuning", "Membuat perkara di hadapan anda: naik, ambil, serah atau buka."],
  ["Peta kecil", "Ketik untuk membuka peta bandar dan memilih tempat."],
];
const KEKUNCI: readonly [string, string][] = [
  ["W A S D", "Berjalan dan memandu. S untuk brek."],
  ["E", "Membuat perkara di hadapan anda: naik, ambil, serah atau buka."],
  ["Shift", "Berlari."],
  ["M", "Membuka peta bandar."],
  ["V", "Menukar pandangan."],
];

/** Rujukan ringkas yang boleh dibuka bila-bila masa; tutorial mengajar perkara yang sama sambil bermain. */
export function CaraBermain({ onTutup }: { onTutup: () => void }) {
  const kawalan = shouldShowTouchControls() ? SENTUH : KEKUNCI;
  const pertama = VEHICLE_CATALOG.filter((m) => m.price > 0).sort((a, b) => a.price - b.price)[0];
  return (
    <Kotak tajuk="Cara bermain" onTutup={onTutup}>
      <div className="cara">
        <h3>Satu penghantaran</h3>
        <ol>
          <li>Masuk ke gudang dan buka meja isihan.</li>
          <li>Tekan Imbas, kemudian Muat. Pilih parsel yang alamatnya dekat antara satu sama lain.</li>
          <li>Tekan Bertolak, letak parsel dalam kenderaan, kemudian naik.</li>
          <li>Ikut jejak kuning di jalan dan berhenti dalam petak putih.</li>
          <li>Ambil parsel, bawa ke pintu, kemudian serahkan.</li>
          <li>Selepas semua dihantar, balik ke meja isihan untuk menutup kerja.</li>
        </ol>
        <h3>Kawalan</h3>
        <dl>
          {kawalan.map(([nama, guna]) => (
            <div key={nama}>
              <dt>{nama}</dt>
              <dd>{guna}</dd>
            </div>
          ))}
        </dl>
        <h3>Naik tahap</h3>
        <ul>
          <li>Setiap penghantaran memberi wang dan XP. XP menaikkan tahap anda.</li>
          <li>
            Kumpul {formatRinggit(pertama.price)} dan capai Lv.{pertama.minLevel} untuk membeli {pertama.name} daripada
            Kak Lina di halaman gudang.
          </li>
          <li>Jumpa Abang Din di dalam gudang untuk membesarkan gudang dan mendapat pekerja.</li>
        </ul>
        <h3>Jaga kerja anda</h3>
        <ul>
          <li>Pelanggan menerima parsel dari 8 pagi hingga 9 malam. Bawa balik baki parsel sebelum itu.</li>
          <li>Isi minyak atau cas bateri di stesen. Servis kenderaan di Bengkel Motor Raju.</li>
          <li>Pandu elok. Hentaman merosakkan kenderaan dan parsel mudah pecah.</li>
        </ul>
        <h3>Maksud perkataan</h3>
        <dl>
          <div>
            <dt>COD</dt>
            <dd>Pelanggan bayar di pintu. Jika tunai, anda pulangkan bakinya.</dd>
          </div>
          <div>
            <dt>Manifest</dt>
            <dd>Senarai parsel yang anda bawa keluar.</dd>
          </div>
          <div>
            <dt>Reputasi</dt>
            <dd>Bintang anda. Setiap bintang menambah upah 5%.</dd>
          </div>
        </dl>
      </div>
      <div className="replace-confirm__actions">
        <button type="button" className="wh-btn wh-btn--primary" onClick={onTutup}>
          Tutup
        </button>
      </div>
    </Kotak>
  );
}
