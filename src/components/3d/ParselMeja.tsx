/** Parsel pulangan di atas meja isihan, dicop mengikut nasibnya, sehingga ringkasan ditutup. */
import { type Slip, useSlip } from "@/delivery/slip-pulangan";
import { useDeliveryStore } from "@/store/delivery";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import { CanvasTexture, type Group, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace } from "three";
import { buangBarang, buatTimbunan } from "./barang-gudang";
import { muatan, skalaParsel } from "./player/muatan";
import { MEJA } from "./player/petak-gudang";

const COP = { esok: ["ESOK", "#1f49b6"], pulang: ["PULANG", "#b3261e"] } as const;
type JenisCop = keyof typeof COP;

function cop(jenis: JenisCop): MeshStandardMaterial {
  const kanvas = document.createElement("canvas");
  kanvas.width = 256;
  kanvas.height = 128;
  const c = kanvas.getContext("2d");
  const [teks, warna] = COP[jenis];
  if (c) {
    c.fillStyle = "#f6f1e4";
    c.fillRect(0, 0, 256, 128);
    c.translate(128, 64);
    c.rotate(-0.08);
    c.strokeStyle = c.fillStyle = warna;
    c.lineWidth = 9;
    c.strokeRect(-112, -42, 224, 84);
    c.font = "800 54px Barlow, sans-serif";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(teks, 0, 3, 204);
  }
  const map = new CanvasTexture(kanvas);
  map.colorSpace = SRGBColorSpace;
  return new MeshStandardMaterial({
    map,
    roughness: 0.9,
    emissive: "#ffffff",
    emissiveMap: map,
    emissiveIntensity: 0.4,
  });
}

/** Kadbod di bawah lampu gudang, secerah kotak di rak di belakangnya. */
const kertas = (warna: string) =>
  new MeshStandardMaterial({ color: warna, roughness: 0.9, emissive: warna, emissiveIntensity: 0.3 });
const buatBahan = () => ({
  kadbod: kertas("#c89b63"),
  pita: kertas("#a07042"),
  esok: cop("esok"),
  pulang: cop("pulang"),
});
type BahanMeja = ReturnType<typeof buatBahan>;

/** Satu timbunan dengan copnya di muka hadapan, menghadap kurier. */
function buatMeja(bahan: BahanMeja, bil: number, jenis: JenisCop): Group {
  const o = buatTimbunan(bil);
  const [kadbod, pita] = o.children as Mesh[];
  kadbod.material = bahan.kadbod;
  pita.material = bahan.pita;
  const label = new Mesh(new PlaneGeometry(0.24, 0.12), bahan[jenis]);
  label.position.set(0, 0.02, -0.176);
  label.rotation.y = Math.PI;
  return o.add(label);
}

/** Satu timbunan bagi setiap tiga parsel, paling banyak dua; setiap nasib mendapat timbunannya sendiri. */
export function timbunanMeja({ esok, pulang, diMeja }: Slip): { bil: number; jenis: JenisCop }[] {
  if (diMeja < 1) return [];
  if (esok && pulang && diMeja > 1) {
    const depan = Math.min(3, esok, diMeja - 1);
    return [
      { bil: depan, jenis: "esok" },
      { bil: Math.min(3, pulang, diMeja - depan), jenis: "pulang" },
    ];
  }
  const jenis = esok ? "esok" : "pulang";
  return [Math.min(3, diMeja), Math.min(3, diMeja - 3)].filter((n) => n > 0).map((bil) => ({ bil, jenis }));
}

function Timbunan({ slip, bahan }: { slip: Slip; bahan: BahanMeja }) {
  const kumpulan = useRef<Group>(null);
  const isi = useMemo(() => {
    const k = skalaParsel();
    return timbunanMeja(slip).map(({ bil, jenis }, i) => {
      const o = buatMeja(bahan, bil, jenis);
      o.scale.setScalar(k);
      o.position.set(MEJA.kosong[i], MEJA.atas + 0.13 * k, MEJA.letakZ);
      return o;
    });
  }, [slip, bahan]);
  useEffect(() => () => isi.forEach(buangBarang), [isi]);
  // Parsel muncul sebaik tangan melepaskannya.
  useFrame(() => {
    if (kumpulan.current) kumpulan.current.visible = !muatan.aktif || muatan.aktif.t === 1;
  });
  return (
    <group ref={kumpulan} name="parsel-meja" visible={false}>
      {isi.map((o, i) => (
        <primitive key={i === 0 ? "pertama" : "kedua"} object={o} />
      ))}
    </group>
  );
}

export function ParselMeja() {
  const slip = useSlip((s) => s.slip);
  const ringkasan = useDeliveryStore((s) => !!s.session.summary);
  const [akhir, setAkhir] = useState<Slip | null>(null);
  const bahan = useMemo(buatBahan, []);
  // Tidak pernah dilukis: shader bahannya disusun di belakang tirai bersama dunia.
  const contoh = useMemo(() => {
    const o = buatMeja(bahan, 1, "esok").add(new Mesh(new PlaneGeometry(0.01, 0.01), bahan.pulang));
    o.visible = false;
    return o;
  }, [bahan]);
  useEffect(
    () => () => {
      buangBarang(contoh);
      for (const b of Object.values(bahan)) {
        b.map?.dispose();
        b.dispose();
      }
    },
    [bahan, contoh],
  );
  useEffect(() => {
    if (slip) setAkhir(slip);
    else if (!ringkasan) setAkhir(null);
  }, [slip, ringkasan]);
  return (
    <>
      <primitive object={contoh} />
      {akhir && akhir.diMeja > 0 && <Timbunan slip={akhir} bahan={bahan} />}
    </>
  );
}
