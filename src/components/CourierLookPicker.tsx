import { COURIER_COLORS, COURIER_MODELS, type CourierLook, courierLookOf, lookCode } from "@/data/courier-look";
import { useId } from "react";
import { useCharacterSet } from "./3d/character-style";
import "./courier-look.css";

const LABEL = { lelaki: "Lelaki", perempuan: "Perempuan", biru: "Biru", hijau: "Hijau", merah: "Merah" };

export function CourierLookPicker({ value, onChange }: { value?: string; onChange: (code: string) => void }) {
  const set = useCharacterSet((s) => s.id);
  const id = useId();
  const look = courierLookOf(value);
  const group = <K extends keyof CourierLook>(key: K, label: string, options: readonly CourierLook[K][]) => (
    <fieldset className="look-options" role="radiogroup" aria-labelledby={`${id}-${key}`}>
      <legend>
        <span id={`${id}-${key}`}>{label}</span>
        {key === "model" && (
          <select
            style={{ marginInlineStart: 8 }}
            aria-label="Gaya watak"
            value={set}
            onChange={(e) => useCharacterSet.setState({ id: e.target.value === "realistik" ? "realistik" : "mini" })}
          >
            <option value="mini">Mini</option>
            <option value="realistik">Realistik</option>
          </select>
        )}
      </legend>
      <div className="look-options__row">
        {options.map((option) => (
          <label key={option} className="look-choice">
            <input
              type="radio"
              name={`${id}-${key}`}
              value={option}
              checked={look[key] === option}
              onChange={() => onChange(lookCode({ ...look, [key]: option }))}
            />
            {key === "color" && <span aria-hidden="true" className={`look-swatch look-swatch--${option}`} />}
            <span>{LABEL[option]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
  return (
    <div className="look-picker">
      {group("model", "Watak", COURIER_MODELS)}
      {group("color", "Warna seragam", COURIER_COLORS)}
    </div>
  );
}
