/**
 * Pelan 040 — borang maklum balas dalam permainan.
 *
 * Dibuka hanya dari menu utama supaya fizik permainan tidak berhenti di tengah
 * jalan. Dengan pelayan online, entri dihantar kepada pemilik; tanpanya, entri
 * kekal pada peranti dan pemain boleh memuat turun .json.
 */
import { Helaian } from "@/components/Helaian";
import { Pautan } from "@/components/Pautan";
import { useSceneStore } from "@/store/game";
import { useGameStateStore } from "@/store/gamestate";
import { Scene } from "@/types/scene";
import { useEffect, useMemo, useState } from "react";
import { adaPelayanMaklum } from "./hantar";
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
      setStatus({
        kind: "ok",
        text:
          result.dihantar === undefined
            ? "Terima kasih. Maklum balas disimpan pada peranti ini."
            : result.dihantar
              ? "Terima kasih. Maklum balas sudah dihantar kepada pembangun."
              : "Terima kasih. Pelayan tidak dapat dihubungi, jadi maklum balas disimpan dan dihantar apabila borang ini dibuka semula.",
      });
      setRating(0);
      setTags([]);
      setNote("");
    } else {
      setStatus({ kind: "error", text: result.error });
    }
  };

  return (
    <Helaian tajuk="Maklum balas" kelas="maklum" onKembali={() => navigate(Scene.SETTINGS)}>
      <p className="nota">
        {adaPelayanMaklum() ? (
          <>
            Dihantar kepada pembangun bersama versi {APP_VERSION}, waktu permainan dan bilangan penghantaran anda.
            Jangan tulis maklumat peribadi. <Pautan ke="privasi">Dasar Privasi</Pautan>
          </>
        ) : (
          <>Versi {APP_VERSION}. Maklum balas kekal pada peranti ini sahaja dan tidak dihantar ke mana-mana.</>
        )}
      </p>

      <fieldset className="kumpulan">
        <legend>Sejauh mana permainan ini jelas?</legend>
        <div className="maklum__nilai">
          {RATING_VALUES.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={rating === value}
              onClick={() => setRating(value)}
              className="wh-btn"
            >
              {RATING_LABELS[value]}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="kumpulan">
        <legend>Apa yang mengelirukan? (pilihan, maksimum {TAG_MAX})</legend>
        <div className="maklum__tanda">
          {CONFUSION_TAGS.map((tag) => (
            <label key={tag}>
              <input type="checkbox" checked={tags.includes(tag)} onChange={() => toggleTag(tag)} />
              <span>{CONFUSION_LABELS[tag]}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <label className="maklum__label" htmlFor="maklum-balas-nota">
        Nota (pilihan)
      </label>
      <textarea
        id="maklum-balas-nota"
        value={note}
        maxLength={NOTE_MAX}
        rows={4}
        onChange={(e) => setNote(e.target.value)}
        className="maklum__nota"
        placeholder="Contoh: susah cari rumah penerima."
      />
      <p className="nota maklum__kira">{`${note.length} / ${NOTE_MAX}`}</p>

      <button
        type="button"
        onClick={() => void handleSubmit()}
        disabled={rating === 0 || busy}
        className="wh-btn wh-btn--primary wh-btn--wide"
      >
        Hantar
      </button>

      <button type="button" onClick={handleExport} className="wh-btn wh-btn--wide">
        Muat turun .json
      </button>
      {summary.count > 0 ? (
        <div className="kumpulan">
          <p>
            {`${summary.count} maklum balas pada peranti ini, purata ${summary.average} daripada 5, ${summary.confusedPercent}% mengelirukan.`}
          </p>
          {summary.topTags.length > 0 && (
            <p className="nota">{`Paling kerap: ${summary.topTags.map((t) => CONFUSION_LABELS[t.tag]).join(", ")}.`}</p>
          )}
        </div>
      ) : (
        <p className="nota">Belum ada maklum balas pada peranti ini.</p>
      )}

      {status && (
        <output
          // <output> membawa implisit role="status"; ini mesej hidup, bukan ralat.
          className="wh-panel__msg"
          data-jenis={status.kind}
        >
          {status.text}
        </output>
      )}
    </Helaian>
  );
}
