import { RAMBUT, courierLookOf } from "@/data/courier-look";
import { assetUrl } from "@/lib/asset-url";
import { sedangLambaiFoto } from "@/store/mod-foto";
import { usePentas } from "@/store/pentas";
import { klipJatuh } from "@/world/hentaman";
import { useGLTF, useTexture } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useDeferredValue, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { CharacterGLB } from "../CharacterGLB";
import type { Clip } from "../character-style";
import { aksi } from "../player/aksi-stesen";
import { playerMutable } from "../player/state";
import { kurierBerbayar, tanganBayar } from "../player/tangan-bayar";
import { pegangTelefon } from "../player/telefon";
import { surfaceLift } from "../surface-lift";
import { capaiPose } from "./capai";
import { Watak } from "./orang";
import { failKepala, kepalaUntuk, rakitKurier } from "./rupa-kurier";
import { useSediaShader } from "./sedia-shader";
import { SERAH, serah } from "./serah";
import { terangGudang } from "./terang-gudang";
import { sediaTopi } from "./topi";

/** Muatkan setiap fail dengan `useGLTF` berasingan: tatasusunan dicache sebagai satu, jadi klip akan dimuat turun berulang. */
export const failOrang = (nama: string) => `/aset/orang/${nama}.glb`;

type Prop = Parameters<typeof CharacterGLB>[0];

const permukaan = (x: number, z: number) => surfaceLift(x, z);

/** Model kurier mengikut pilihan pemain; simpanan lama membawa nilai yang sama. */
function pilihModel({ model, look, dockWorker }: Prop) {
  if (dockWorker) return { nama: "dok", jantina: "l" as const, warna: undefined };
  if (model === "receiverF") return { nama: "terima-p1", jantina: "p" as const, warna: undefined };
  if (model === "receiverM") return { nama: "terima-l1", jantina: "l" as const, warna: undefined };
  const rupa = courierLookOf(look);
  const jantina = rupa.model === "perempuan" ? ("p" as const) : ("l" as const);
  return { nama: `kurier-${jantina}`, jantina, warna: rupa.color, rupa };
}

const failTopeng = (jantina: "l" | "p") => [failKepala(`badan-${jantina}.webp`), failKepala("janggut.webp")];

/** Badan kurier dengan kepala pilihan pemain; orang lain dan kurier lama memakai modelnya sendiri. */
function useSumber({ nama, jantina, rupa }: ReturnType<typeof pilihModel>): THREE.Object3D {
  const sendiri = failOrang(nama);
  const fail = rupa && kepalaUntuk(rupa);
  const badan = useGLTF(assetUrl(sendiri)).scene;
  // Bilangan hook tetap sama: tanpa pilihan, model sendiri dibaca semula daripada cache.
  const kepala = useGLTF(assetUrl(fail ? failKepala(fail) : sendiri)).scene;
  const kaca = useGLTF(assetUrl(rupa?.gaya?.kaca ? failKepala("kaca.glb") : sendiri)).scene;
  const topeng = failTopeng(jantina);
  const [topengBadan, janggut] = useTexture(topeng.map(assetUrl));
  return useMemo(() => {
    const gaya = rupa?.gaya;
    if (!rupa || !gaya) return badan;
    for (const t of [topengBadan, janggut]) {
      t.flipY = false;
      t.colorSpace = THREE.NoColorSpace;
      t.anisotropy = 4;
      t.needsUpdate = true;
    }
    return rakitKurier({ ...rupa, gaya }, { badan, kepala, kaca: gaya.kaca ? kaca : null, topengBadan, janggut });
  }, [rupa, badan, kepala, kaca, topengBadan, janggut]);
}

// Semua gaya sudah ada sebelum menu dibuka, jadi memilih rupa tidak memuat turun apa-apa.
for (const [j, model] of [
  ["l", "lelaki"],
  ["p", "perempuan"],
] as const) {
  for (const rambut of RAMBUT[model]) useGLTF.preload(assetUrl(failKepala(`${j}-${rambut}.glb`)));
  useTexture.preload(failTopeng(j).map(assetUrl));
}
useGLTF.preload(assetUrl(failKepala("kaca.glb")));

/** Pada skrin pilih watak kurier memandang pemain. */
function dipilih() {
  const { aktif, sudut } = usePentas.getState();
  return aktif && (sudut === "watak" || sudut === "muka");
}

/** Pengganti `CharacterGLB` dalam rupa baharu, dengan prop dan urutan bingkai yang sama. */
export default function WatakKurier(p: Prop) {
  // Kepala lain dimuat di latar; kurier yang sedang kelihatan kekal sehingga gantinya sedia.
  const look = useDeferredValue(p.look);
  const pilihan = pilihModel({ ...p, look });
  const { jantina, warna } = pilihan;
  const sumber = useSumber(pilihan);
  const gerak = useGLTF(assetUrl(failOrang(`gerak-${jantina}`)));
  const topi = useGLTF(assetUrl("/aset/jalan/topi.glb"));
  sediaTopi(topi.scene);
  const { noShadow, getOpacity } = p;
  const root = useRef<THREE.Group>(null);
  const lutsinar = !!getOpacity;
  const w = useMemo(
    () => new Watak(sumber, gerak, { warna, lutsinar, tanpaBayang: noShadow, dalaman: !noShadow }),
    [sumber, gerak, warna, lutsinar, noShadow],
  );
  useSediaShader(w.akar, { terus: true });
  const klip = useRef<Clip>("idle");
  const bayarTadi = useRef(false);
  const selesai = useRef(Number.NEGATIVE_INFINITY);
  useEffect(() => {
    w.hidupkan();
    // Alat ukur gerakan (dev) membaca tulang sebenar.
    if (import.meta.env.DEV) Object.assign(window, { [`__watak_${p.pickClip?.name ?? p.model}`]: w });
    return () => w.buang();
  }, [w, p.pickClip, p.model]);
  useFrame(({ camera }, dt) => {
    p.beforeAnimate?.();
    const { clip } = p.pickClip?.() ?? { clip: p.clip ?? "idle" };
    if (clip === "pickup" && klip.current !== "pickup") w.angkatBarang();
    const kini = performance.now();
    if (p.pickClip && !getOpacity) {
      const berubah = clip !== klip.current;
      if (berubah && clip === "take") serah.mula = kini;
      if (berubah && klip.current === "take") {
        serah.mula = 0;
        selesai.current = kini;
        w.tahan = 0.12;
      } else if (berubah) {
        w.tahan = 0;
      }
    }
    // Tangan kurier kekal pada kotak sehingga penghuni memegangnya.
    w.beku = !!p.pickClip && !getOpacity && serah.menunggu && w.laju < 0.3;
    if (w.beku) selesai.current = kini;
    const sejak = (kini - serah.mula) / 1000;
    const usai = (kini - selesai.current) / 1000;
    const memanggil = clip === "take" && sejak < SERAH.salam;
    const melambai = usai > SERAH.lambai && usai < SERAH.lambai + 2.2 && w.laju < 0.3 && clip === "idle";
    klip.current = clip;
    const berhadapan =
      !!p.pickClip && !getOpacity && (clip === "take" || w.beku || melambai) && kini - serah.masaMata < 200;
    const pandu = clip === "drive";
    const bawa = clip === "carry" || clip === "carryWalk" || clip === "pickup" || clip === "take";
    w.kemas(p.timeScale === 0 ? 0 : dt, {
      mod: pandu ? "duduk" : "kaki",
      // Kurier berdiri di laman, jauh dari pintu: ia melambai memberi salam, bukan mengetuk.
      aksi:
        memanggil || melambai || (p.pickClip && !getOpacity && clip === "idle" && sedangLambaiFoto()) ? "lambai" : null,
      bawa,
      jatuh: p.pickClip && !pandu && !getOpacity && playerMutable.jatuh ? klipJatuh(playerMutable.jatuh.t) : null,
      bercakap: memanggil || (clip === "take" && sejak % 6.4 > 3.6) || melambai,
      senyum: clip === "take" || melambai ? 0.6 : 0.12,
      pandang: berhadapan ? serah.mata : p.pickClip && !getOpacity && dipilih() ? camera.position : null,
      tanah: permukaan,
      pentas: !p.pickClip && !!noShadow,
    });
    if (root.current && !noShadow) terangGudang(w.cahayaDalam, root.current);
    if (getOpacity) w.kelegapan(getOpacity());
    // Tangan kiri menampung kotak sementara tangan kanan mengambil wang, memulangkan baki atau menunjukkan kod QR.
    const berbayar = !!p.pickClip && !getOpacity && clip === "take" && !w.beku && kurierBerbayar();
    if (berbayar !== bayarTadi.current) w.tukarTangan(-1);
    bayarTadi.current = berbayar;
    w.kananBebas = memanggil || berbayar;
    if (root.current) p.afterAnimate?.(root.current, dt);
    if (berbayar && root.current) {
      capaiPose(w, root.current, -1, tanganBayar.kurier.titik, tanganBayar.kurier.putar);
      w.genggam[1] = tanganBayar.kurier.genggam;
    }
    const pegang = pandu || bawa || !!playerMutable.transition;
    const alat = !!p.pickClip && !pandu && !getOpacity && aksi.pegang;
    const skrin = !!p.pickClip && !pandu && !getOpacity && pegangTelefon();
    w.siapkanTangan(
      pegang || skrin || (alat && aksi.alat?.jenis === "bateri"),
      (pegang && !memanggil) || skrin || alat,
    );
  });
  // Pose penunggang, parsel dan telefon mengingati tulang mengikut akar ini, jadi model baharu mendapat akar baharu.
  return (
    <group key={w.akar.uuid} ref={root} name={`character-${p.model}`} userData={{ characterModel: p.model, watak: w }}>
      <primitive object={w.akar} />
    </group>
  );
}
