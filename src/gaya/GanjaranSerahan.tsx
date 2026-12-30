import { formatRinggit } from "@/lib/utils";
import { useEffect } from "react";
import { TAHAN_MS, useGanjaran } from "./ganjaran";
import "./gaya.css";

/** Notis di atas skrin sudah dibacakan kepada pembaca skrin, jadi slip ini hanya untuk mata. */
export function GanjaranSerahan() {
  const kini = useGanjaran((s) => s.kini);
  useEffect(() => {
    if (!kini) return;
    const id = window.setTimeout(() => useGanjaran.setState({ kini: null }), TAHAN_MS);
    return () => window.clearTimeout(id);
  }, [kini]);
  if (!kini) return null;
  return (
    <p className="ganjaran" key={kini.n} aria-hidden="true">
      <strong>+{formatRinggit(kini.wang)}</strong>
      <span>+{kini.xp} XP</span>
    </p>
  );
}
