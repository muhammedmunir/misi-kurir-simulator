import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import { ciptaResolusi } from "./resolusi";

export function ResolusiSuai({ onTurun }: { onTurun: (nisbah: number) => void }) {
  const ukur = useRef<ReturnType<typeof ciptaResolusi>>(null);
  const lama = useRef({ masa: 0, nisbah: 0 });
  useFrame(() => {
    ukur.current ??= ciptaResolusi();
    const kini = performance.now();
    const nisbah = lama.current.masa ? ukur.current((kini - lama.current.masa) / 1000) : 0;
    lama.current.masa = kini;
    if (!nisbah || nisbah === lama.current.nisbah) return;
    lama.current.nisbah = nisbah;
    onTurun(nisbah);
  });
  return null;
}
