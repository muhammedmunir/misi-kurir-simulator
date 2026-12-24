import { assetUrl } from "@/lib/asset-url";
import { useMuat } from "@/store/muat";
import { useEffect, useState } from "react";
import { RUPA_BAHARU } from "./3d/rupa";
import { Logo } from "./Ikon";

/** Gambar utama yang sama dengan skrin pembuka (index.html); pudar apabila dunia sebenar siap di belakangnya. */
export function Latar() {
  const siap = useMuat((s) => s.siap) && RUPA_BAHARU;
  return (
    <picture className="latar" data-siap={siap || undefined}>
      <source media="(max-aspect-ratio: 9/10)" srcSet={assetUrl("/aset/menu/utama-tegak.webp")} />
      <source media="(max-height: 500px)" srcSet={assetUrl("/aset/menu/utama-1280.webp")} />
      <img src={assetUrl("/aset/menu/utama.webp")} alt="" width={1920} height={1080} fetchPriority="high" />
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

/** Dipaparkan apabila dunia perlu disusun semula semasa bermain. Kelas `terbuka` memudarkannya. */
export function SkrinMuat({ siap = false }: { siap?: boolean }) {
  const { bahagian, langkah } = useMuat();
  const [hilang, setHilang] = useState(false);
  // Biasanya bandar sudah siap di belakang skrin pembuka, jadi tiada bar untuk ditunjukkan.
  const [terus] = useState(siap);
  const [petua] = useState(() => PETUA[Math.floor(Math.random() * PETUA.length)]);
  useEffect(() => {
    if (!siap) {
      setHilang(false);
      return;
    }
    const id = window.setTimeout(() => setHilang(true), 600);
    return () => window.clearTimeout(id);
  }, [siap]);
  // Rupa realistik: menu itu sendiri ialah bandar, dan kamera berayun ke dalam permainan.
  if (hilang || (terus && siap && RUPA_BAHARU)) return null;
  if (terus && siap)
    return (
      <div className="muat muat--buka">
        <Latar />
      </div>
    );
  const peratus = Math.round(bahagian * 100);
  return (
    <div className={`muat${siap ? " terbuka" : ""}`}>
      <Latar />
      <div className="layar muat__jenama" aria-hidden="true">
        <div className="menu__jenama">
          <Logo lebar={76} />
          <strong>MISI KURIR</strong>
        </div>
      </div>
      <div className="muat__isi">
        <p className="muat__petua">{petua}</p>
        <div className="muat__baris">
          <output>{langkah}</output>
          <span>{peratus}%</span>
        </div>
        <div className="muat__jalan" aria-hidden="true">
          <span style={{ transform: `scaleX(${bahagian})` }} />
        </div>
      </div>
    </div>
  );
}
