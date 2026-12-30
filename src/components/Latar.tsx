import { assetUrl } from "@/lib/asset-url";
import { PORTAL } from "@/lib/portal";
import { LANGKAH_CAHAYA, useMuat } from "@/store/muat";
import { gambarUtama, musimKini, notisMusim, salamMusim } from "@/world/musim";
import { useEffect, useState } from "react";
import { RUPA_BAHARU, pilihRingan } from "./3d/rupa";
import { Logo } from "./Ikon";
import { KodBar } from "./KodBar";

/** Gambar utama yang sama dengan skrin pembuka (index.html); pudar apabila dunia sebenar siap di belakangnya. */
export function Latar() {
  const siap = useMuat((s) => s.siap) && RUPA_BAHARU;
  return (
    <picture className="latar" data-siap={siap || undefined}>
      <source media="(max-aspect-ratio: 9/10)" srcSet={assetUrl(gambarUtama("-tegak"))} />
      <source media="(max-height: 500px)" srcSet={assetUrl(gambarUtama("-1280"))} />
      <img src={assetUrl(gambarUtama())} alt="" width={1920} height={1080} fetchPriority="high" />
    </picture>
  );
}

const PETUA = [
  "Tekan M untuk membuka peta bandar dan melihat laluan ke alamat seterusnya.",
  "Parkir dalam kotak putih di hadapan alamat untuk menyiapkan misi harian.",
  "Parsel ekspres dibayar lebih jika sampai sebelum masa tamat.",
  "Pelanggan COD membayar tunai. Kira baki dengan betul sebelum menyerahkan parsel.",
  "Kenderaan elektrik boleh dicas di gudang atau di stesen cas.",
  "Hujan membuat jalan licin. Perlahankan kenderaan sebelum membelok.",
];

/** Tiada kemajuan selama ini bermakna sambungan perlahan, atau peranti tidak mampu menyediakan grafik. */
const TERSEKAT_MS = 30_000;
function NotaTersekat() {
  const [punca, setPunca] = useState<"rangkaian" | "grafik" | null>(null);
  // Diperiksa sekali sesaat: melukis semula skrin muat pada setiap kemajuan menahan bandar daripada siap.
  useEffect(() => {
    let terakhir = -1;
    let sejak = 0;
    const id = window.setInterval(() => {
      const { bahagian, langkah } = useMuat.getState();
      if (bahagian !== terakhir) {
        terakhir = bahagian;
        sejak = performance.now();
      }
      const tersekat = performance.now() - sejak > TERSEKAT_MS;
      setPunca(tersekat ? (langkah === LANGKAH_CAHAYA ? "grafik" : "rangkaian") : null);
    }, 1000);
    return () => window.clearInterval(id);
  }, []);
  if (!punca) return null;
  const berat = punca === "grafik";
  return (
    <div className="muat__nota" role="alert">
      <p>
        {berat
          ? "Grafik realistik terlalu berat untuk peranti ini."
          : "Sambungan internet perlahan. Muat turun masih berjalan."}
      </p>
      <button
        type="button"
        className="wh-btn"
        onClick={() => {
          if (berat) pilihRingan();
          window.location.reload();
        }}
      >
        {berat ? "Guna rupa ringan" : "Muat semula"}
      </button>
    </div>
  );
}

/** Dipaparkan apabila dunia perlu disusun semula semasa bermain. Kelas `terbuka` memudarkannya. */
export function SkrinMuat({ siap = false }: { siap?: boolean }) {
  const { bahagian, langkah } = useMuat();
  const [hilang, setHilang] = useState(false);
  // Biasanya bandar sudah siap di belakang skrin pembuka, jadi tiada bar untuk ditunjukkan.
  const [terus] = useState(siap);
  const [petua] = useState(() => {
    const musim = musimKini();
    return musim ? notisMusim(musim, new Date()) : PETUA[Math.floor(Math.random() * PETUA.length)];
  });
  useEffect(() => {
    if (!siap) {
      setHilang(false);
      return;
    }
    const id = window.setTimeout(() => setHilang(true), 600);
    return () => window.clearTimeout(id);
  }, [siap]);
  if (hilang) return null;
  // Kotak menu ditolak ke tepi. Dalam rupa realistik bandar sudah kelihatan di belakangnya.
  if (terus && siap)
    return (
      <>
        {!RUPA_BAHARU && (
          <div className="muat muat--buka">
            <Latar />
          </div>
        )}
        <div className="layar muat__kotak" />
      </>
    );
  const peratus = Math.round(bahagian * 100);
  return (
    <div className={`muat${siap ? " terbuka" : ""}`}>
      <Latar />
      <div className="layar muat__jenama" aria-hidden="true">
        <div className="menu__jenama">
          <strong>MISI KURIR</strong>
          <p>{salamMusim(musimKini(), new Date())}</p>
          <Logo lebar={76} />
        </div>
      </div>
      <div className="muat__isi">
        <div className="muat__slip">
          <div className="muat__kod" aria-hidden="true">
            <KodBar teks="MISI KURIR" />
            <span style={{ clipPath: `inset(0 ${100 - peratus}% 0 0)` }}>
              <KodBar teks="MISI KURIR" />
            </span>
          </div>
          <div className="muat__baris">
            <output>{langkah}</output>
            <span>{peratus}%</span>
          </div>
        </div>
        {PORTAL && !siap && <NotaTersekat />}
        <p className="muat__petua">{petua}</p>
      </div>
    </div>
  );
}
