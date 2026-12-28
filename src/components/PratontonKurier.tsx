import { useGameStateStore } from "@/store/gamestate";
import { Component, type ReactNode, Suspense, lazy, useEffect, useState } from "react";
import { RUPA_BAHARU } from "./3d/rupa";
import { lookLabel } from "./CourierLookPicker";

const muatPratonton = () => import("./CourierPreview");
const CourierPreview = lazy(muatPratonton);
// Pratonton hanya untuk rupa ringan; rupa realistik menunjukkan kurier di dunia sebenar.
if (!RUPA_BAHARU) void muatPratonton().catch(() => {});

class PreviewBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? (
      <p className="courier-preview__status">Pratonton tidak tersedia. Anda masih boleh memilih watak.</p>
    ) : (
      this.props.children
    );
  }
}

/** Kurier yang sedang dipilih, di dalam helaian. Rupa realistik menunjukkannya di pentas menu. */
export function PratontonKurier({ look, dekat }: { look: string; dekat: boolean }) {
  const reduceMotion = useGameStateStore((s) => s.settings.reducedMotion);
  const [systemStill, setSystemStill] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setSystemStill(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  if (RUPA_BAHARU) return null;
  return (
    <div className="courier-preview" role="img" aria-label={`Pratonton watak: ${lookLabel(look).toLowerCase()}`}>
      <PreviewBoundary>
        <Suspense fallback={<p className="courier-preview__status">Memuatkan pratonton…</p>}>
          <CourierPreview look={look} still={reduceMotion || systemStill} dekat={dekat} />
        </Suspense>
      </PreviewBoundary>
    </div>
  );
}
