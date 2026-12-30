"use client";
import { useId } from "react";
import {
  MEMBER_PALETTE,
  DEFAULT_MEMBER_COLOR,
  parseHexColor,
  paletteSwatch,
} from "@/lib/member-color";

export function ColorPalette({
  name,
  value,
  legend = "Couleur",
}: {
  name: string;
  value?: string | null;
  legend?: string;
}) {
  const labelId = useId();
  const stored = value?.trim() || DEFAULT_MEMBER_COLOR;
  const known = paletteSwatch(stored);
  const extra =
    !known && parseHexColor(stored)
      ? { hex: stored, label: "Couleur enregistrée" }
      : null;
  const swatches = extra ? [extra, ...MEMBER_PALETTE] : MEMBER_PALETTE;
  const selected = (known?.hex || extra?.hex || DEFAULT_MEMBER_COLOR).toLowerCase();
  return (
    <div className="grid gap-2 text-xs text-muted-foreground">
      <span id={labelId}>{legend}</span>
      <div
        role="radiogroup"
        aria-labelledby={labelId}
        className="flex flex-wrap gap-2"
      >
        {swatches.map((swatch) => {
          const checked = swatch.hex.toLowerCase() === selected;
          return (
            <label
              key={swatch.hex}
              className="inline-flex size-11 cursor-pointer items-center justify-center rounded-full border border-transparent outline-none has-[:checked]:border-foreground has-[:checked]:ring-2 has-[:checked]:ring-ring has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring"
            >
              <input
                type="radio"
                name={name}
                value={swatch.hex}
                defaultChecked={checked}
                required
                className="sr-only"
              />
              <span
                aria-hidden="true"
                className="size-7 rounded-full"
                style={{ background: swatch.hex }}
              />
              <span className="sr-only">{swatch.label}</span>
            </label>
          );
        })}
      </div>
    </div>
  );
}
