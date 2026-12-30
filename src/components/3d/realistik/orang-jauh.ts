import { assetUrl } from "@/lib/asset-url";
import { useGLTF } from "@react-three/drei";
import { TELEFON } from "../rupa";

/** Satu jaring seorang bagi jarak jauh, dijana oleh `scripts/bakar-orang-jauh.mjs`. Hanya telefon memuatkannya. */
const FAIL = "aset/orang-jauh/semua.glb";
if (TELEFON) useGLTF.preload(assetUrl(FAIL));
export const useOrangJauh = TELEFON ? () => useGLTF(assetUrl(FAIL)).nodes : () => null;

/** Orang lebih jauh daripada ini setinggi kurang 100 piksel pada telefon. */
export const JARAK_RINGAN = 12;
