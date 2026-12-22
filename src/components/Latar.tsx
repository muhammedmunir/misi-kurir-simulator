import { assetUrl } from "@/lib/asset-url";
import { useMuat } from "@/store/muat";
import { useEffect, useState } from "react";
import { RUPA_BAHARU } from "./3d/rupa";

/** Gambar bandar yang sama dengan bingkai kamera menu; pudar apabila dunia sebenar siap di belakangnya. */
export function Latar() {
  const siap = useMuat((s) => s.siap) && RUPA_BAHARU;
  return (
    <div className="latar" data-siap={siap || undefined} aria-hidden="true">
      <img src={assetUrl("/aset/menu/bandar.webp")} alt="" width={1920} height={1080} fetchPriority="high" />
    </div>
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

/** Dipaparkan apabila pemain masuk sebelum dunia siap. Kelas `terbuka` memudarkannya. */
export function SkrinMuat({ siap = false }: { siap?: boolean }) {
  const { bahagian, langkah } = useMuat();
  const [hilang, setHilang] = useState(false);
  const [petua] = useState(() => PETUA[Math.floor(Math.random() * PETUA.length)]);
  useEffect(() => {
    if (!siap) {
      setHilang(false);
      return;
    }
    const id = window.setTimeout(() => setHilang(true), 600);
    return () => window.clearTimeout(id);
  }, [siap]);
  if (hilang) return null;
  const peratus = Math.round(bahagian * 100);
  return (
    <div className={`muat${siap ? " terbuka" : ""}`}>
      <Latar />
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
