import { assetUrl } from "@/lib/asset-url";
import { useGLTF } from "@react-three/drei";
import { useEffect, useMemo } from "react";
import { binaKenderaan } from "./KenderaanJauh";
import { MODEL, failBadan } from "./kenderaan";
import { buangGeometri } from "./kenderaan-bahagian";
import { useSediaShader } from "./sedia-shader";

/** Kenderaan pegun tanpa penunggang di sebelah Kak Lina. */
export default function PameranBaharu({ id }: { id: string }) {
  const model = useGLTF(assetUrl(failBadan(MODEL[id]))).scene;
  const k = useMemo(() => binaKenderaan(id, model), [id, model]);
  useSediaShader(k.akar);
  useEffect(
    () => () => {
      for (const b of k.bahan) b.dispose();
      buangGeometri(k.plat, k.engkol?.akar, k.kotak, k.kod?.tetap, k.kod?.hendal);
    },
    [k],
  );
  return <primitive object={k.akar} />;
}
