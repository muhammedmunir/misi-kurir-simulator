/**
 * Pelan 040 — borang maklum balas dalam permainan.
 *
 * Dibuka hanya dari menu utama supaya fizik permainan tidak berhenti di tengah
 * jalan. Semua maklum balas kekal pada peranti pemain: tiada permintaan keluar.
 * Pemain memuat turun .json dan menghantarnya sendiri kepada pemilik.
 */
import { useSceneStore } from "@/store/game";
import { useGameStateStore } from "@/store/gamestate";
import { Scene } from "@/types/scene";
import { useEffect, useMemo, useState } from "react";
import { APP_VERSION, summarize, useFeedbackStore } from "./store";
import { CONFUSION_LABELS, CONFUSION_TAGS, type ConfusionTag, NOTE_MAX, RATE_MAX, RATE_MIN, TAG_MAX } from "./types";

// Label penuh untuk setiap tahap — pemain membaca label, bukan nombor saja.
const RATING_LABELS: Record<number, string> = {
  1: "1 - sangat mengelirukan",
  2: "2 - mengelirukan",
  3: "3 - biasa",
  4: "4 - jelas",
  5: "5 - senang",
};

const RATING_VALUES = Array.from({ length: RATE_MAX - RATE_MIN + 1 }, (_, i) => RATE_MIN + i);

export function FeedbackForm() {
  const navigate = useSceneStore((s) => s.navigate);
  const submit = useFeedbackStore((s) => s.submit);
  const load = useFeedbackStore((s) => s.load);
  const exportJson = useFeedbackStore((s) => s.exportJson);
  const entries = useFeedbackStore((s) => s.entries);
  const summary = useMemo(() => summarize(entries), [entries]);

  const [rating, setRating] = useState<number>(0);
  const [tags, setTags] = useState<ConfusionTag[]>([]);
  const [note, setNote] = useState("");
  const [status, setStatus] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleTag = (tag: ConfusionTag) => {
    setTags((current) => {
      if (current.includes(tag)) return current.filter((t) => t !== tag);
      // Lebih daripada TAG_MAX tidak diterima validate.ts; elakkan dengan
      // mengabaikan pilihan tambahan dan beritahu pemain.
      if (current.length >= TAG_MAX) return current;
      return [...current, tag];
    });
  };

  const handleExport = () => {
    const blob = new Blob([exportJson()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `maklum-balas-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleSubmit = async () => {
    setBusy(true);
    setStatus(null);
    const gameState = useGameStateStore.getState();
    const result = await submit(
      { rating, confusion: tags, note },
      {
        scene: "menu",
        gameMinutes: gameState.worldMinutes,
        deliveries: gameState.player?.successfulDeliveries ?? null,
      },
    );
    setBusy(false);
    if (result.ok) {
      setStatus({ kind: "ok", text: "Terima kasih. Maklum balas disimpan pada peranti ini." });
      setRating(0);
      setTags([]);
      setNote("");
    } else {
      setStatus({ kind: "error", text: result.error });
    }
  };

  return (
    <div className="panel" style={panelStyle}>
      <div style={headerStyle}>
        <button type="button" onClick={() => navigate(Scene.MENU)} style={backStyle}>
          ← Kembali
        </button>
        <h2 style={{ margin: 0, fontSize: "20px", fontWeight: 700 }}>Maklum balas</h2>
      </div>

      <div style={bodyStyle}>
        <p style={hintStyle}>
          Versi {APP_VERSION}. Maklum balas kekal pada peranti ini sahaja — tiada apa-apa dihantar ke luar.
        </p>

        <fieldset style={groupStyle}>
          <legend style={legendStyle}>Sejauh mana permainan ini jelas?</legend>
          <div style={ratingRowStyle}>
            {RATING_VALUES.map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={rating === value}
                onClick={() => setRating(value)}
                style={{
                  ...ratingButtonStyle,
                  background: rating === value ? "var(--color-primary, #f59e0b)" : "rgba(255,255,255,0.06)",
                  color: rating === value ? "#1a1a2e" : "#e8e8f0",
                  borderColor: rating === value ? "var(--color-primary, #f59e0b)" : "rgba(255,255,255,0.14)",
                }}
              >
                {RATING_LABELS[value]}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset style={groupStyle}>
          <legend style={legendStyle}>Apa yang mengelirukan? (pilihan, maksimum {TAG_MAX})</legend>
          <div style={tagGridStyle}>
            {CONFUSION_TAGS.map((tag) => (
              <label key={tag} style={tagLabelStyle}>
                <input
                  type="checkbox"
                  checked={tags.includes(tag)}
                  onChange={() => toggleTag(tag)}
                  style={{ width: "18px", height: "18px", accentColor: "#f59e0b" }}
                />
                <span>{CONFUSION_LABELS[tag]}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <label style={noteLabelStyle} htmlFor="maklum-balas-nota">
          Nota (pilihan)
        </label>
        <textarea
          id="maklum-balas-nota"
          value={note}
          maxLength={NOTE_MAX}
          rows={4}
          onChange={(e) => setNote(e.target.value)}
          style={noteStyle}
          placeholder="Contoh: susah cari rumah penerima."
        />
        <p style={counterStyle}>{`${note.length} / ${NOTE_MAX}`}</p>

        <button
          type="button"
          onClick={() => void handleSubmit()}
          disabled={rating === 0 || busy}
          style={{
            ...primaryStyle,
            opacity: rating === 0 || busy ? 0.45 : 1,
            cursor: rating === 0 || busy ? "not-allowed" : "pointer",
          }}
        >
          Hantar
        </button>

        <button type="button" onClick={handleExport} style={secondaryStyle}>
          Muat turun .json
        </button>
        {summary.count > 0 ? (
          <div style={summaryStyle}>
            <p style={{ margin: 0, fontSize: "14px", fontWeight: 600 }}>
              {`${summary.count} maklum balas pada peranti ini — purata ${summary.average} daripada 5, ${summary.confusedPercent}% mengelirukan.`}
            </p>
            {summary.topTags.length > 0 && (
              <p style={{ margin: "6px 0 0", fontSize: "13px", color: "#9a9ab0" }}>
                {`Paling kerap: ${summary.topTags.map((t) => CONFUSION_LABELS[t.tag]).join(", ")}.`}
              </p>
            )}
          </div>
        ) : (
          <p style={hintStyle}>Belum ada maklum balas pada peranti ini.</p>
        )}

        {status && (
          <output
            // <output> membawa implisit role="status"; ini mesej hidup, bukan ralat.
            style={{
              margin: 0,
              padding: "12px 14px",
              borderRadius: "10px",
              background: status.kind === "ok" ? "rgba(34,197,94,0.14)" : "rgba(239,68,68,0.14)",
              color: status.kind === "ok" ? "#86efac" : "#fca5a5",
              fontSize: "14px",
            }}
          >
            {status.text}
          </output>
        )}
      </div>
    </div>
  );
}

const panelStyle: React.CSSProperties = {
  height: "100%",
  display: "flex",
  flexDirection: "column",
  background: "rgba(10, 10, 15, 0.97)",
  padding: "24px 20px",
  color: "#e8e8f0",
};

const headerStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: "12px",
  marginBottom: "16px",
  flexShrink: 0,
};

const backStyle: React.CSSProperties = {
  padding: "8px 12px",
  background: "rgba(255,255,255,0.1)",
  border: "none",
  borderRadius: "8px",
  color: "#e8e8f0",
  cursor: "pointer",
  fontSize: "14px",
};

const bodyStyle: React.CSSProperties = {
  flex: 1,
  overflowY: "auto",
  display: "flex",
  flexDirection: "column",
  gap: "16px",
  maxWidth: "560px",
  width: "100%",
  margin: "0 auto",
  paddingBottom: "24px",
};

const hintStyle: React.CSSProperties = {
  margin: 0,
  fontSize: "13px",
  color: "#9a9ab0",
  lineHeight: 1.5,
};

const groupStyle: React.CSSProperties = {
  border: "1px solid rgba(255,255,255,0.1)",
  borderRadius: "12px",
  padding: "12px 14px",
  margin: 0,
};

const legendStyle: React.CSSProperties = {
  fontSize: "14px",
  fontWeight: 600,
  color: "#e8e8f0",
  padding: "0 6px",
};

const ratingRowStyle: React.CSSProperties = {
  display: "flex",
  flexWrap: "wrap",
  gap: "8px",
  marginTop: "8px",
};

const ratingButtonStyle: React.CSSProperties = {
  // Basis 50% supaya pada skrin telefon (badan ~280px) hanya satu butang muat
  // dalam satu baris; pada desktop dua atau tiga butang perkongsian baris.
  flex: "1 1 50%",
  minHeight: "44px",
  padding: "10px 8px",
  border: "1px solid rgba(255,255,255,0.14)",
  borderRadius: "10px",
  fontSize: "13px",
  fontWeight: 600,
  cursor: "pointer",
};

const tagGridStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
  gap: "8px",
  marginTop: "8px",
};

const tagLabelStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: "10px",
  minHeight: "44px",
  padding: "8px 10px",
  borderRadius: "10px",
  background: "rgba(255,255,255,0.04)",
  fontSize: "14px",
  cursor: "pointer",
};

const noteLabelStyle: React.CSSProperties = {
  fontSize: "14px",
  fontWeight: 600,
};

const noteStyle: React.CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  padding: "10px 12px",
  borderRadius: "10px",
  border: "1px solid rgba(255,255,255,0.14)",
  background: "rgba(255,255,255,0.05)",
  color: "#e8e8f0",
  fontSize: "14px",
  fontFamily: "inherit",
  resize: "vertical",
};

const summaryStyle: React.CSSProperties = {
  padding: "12px 14px",
  borderRadius: "10px",
  background: "rgba(255,255,255,0.05)",
  border: "1px solid rgba(255,255,255,0.1)",
  color: "#e8e8f0",
};

const counterStyle: React.CSSProperties = {
  margin: "-12px 0 0",
  fontSize: "12px",
  color: "#9a9ab0",
  textAlign: "right",
};

const primaryStyle: React.CSSProperties = {
  minHeight: "48px",
  padding: "14px 20px",
  border: "none",
  borderRadius: "12px",
  background: "var(--color-primary, #f59e0b)",
  color: "var(--color-primary-text, #1a1a2e)",
  fontSize: "16px",
  fontWeight: 700,
};

const secondaryStyle: React.CSSProperties = {
  minHeight: "44px",
  padding: "12px 20px",
  border: "1px solid rgba(255,255,255,0.16)",
  borderRadius: "12px",
  background: "rgba(255,255,255,0.05)",
  color: "#e8e8f0",
  fontSize: "15px",
  fontWeight: 600,
  cursor: "pointer",
};
