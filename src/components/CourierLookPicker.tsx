import { COURIER_COLORS, COURIER_MODELS, type CourierLook, courierLookOf, lookCode } from "@/data/courier-look";
import { useId } from "react";
import "./courier-look.css";

const LABEL = { lelaki: "Lelaki", perempuan: "Perempuan", biru: "Biru", hijau: "Hijau", merah: "Merah" };

export function lookLabel(value?: string): string {
  const { model, color } = courierLookOf(value);
  return `${LABEL[model]}, seragam ${LABEL[color].toLowerCase()}`;
}

export function CourierLookPicker({ value, onChange }: { value?: string; onChange: (code: string) => void }) {
  const id = useId();
  const look = courierLookOf(value);
  const group = <K extends keyof CourierLook>(key: K, label: string, options: readonly CourierLook[K][]) => (
    <fieldset className="look-options" role="radiogroup" aria-labelledby={`${id}-${key}`}>
      <legend>
        <span id={`${id}-${key}`}>{label}</span>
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
