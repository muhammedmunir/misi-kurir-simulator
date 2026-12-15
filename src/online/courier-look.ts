export const COURIER_MODELS = ["lelaki", "perempuan"] as const;
export const COURIER_COLORS = ["biru", "hijau", "merah"] as const;

export type CourierLook = Readonly<{
  model: (typeof COURIER_MODELS)[number];
  color: (typeof COURIER_COLORS)[number];
}>;

export const DEFAULT_COURIER_LOOK: CourierLook = { model: "lelaki", color: "biru" };

export function lookCode({ model, color }: CourierLook): string {
  return `${model}-${color}`;
}

const looksByCode = new Map(
  COURIER_MODELS.flatMap((model) =>
    COURIER_COLORS.map((color) => [lookCode({ model, color }), { model, color }] as const),
  ),
);

export function isLookCode(raw: unknown): raw is string {
  return typeof raw === "string" && looksByCode.has(raw);
}

export function courierLookOf(raw: unknown): CourierLook {
  return (typeof raw === "string" && looksByCode.get(raw)) || DEFAULT_COURIER_LOOK;
}
