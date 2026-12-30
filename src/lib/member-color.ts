/** Surface carte du thème sombre : oklch(0.2 0.008 300), mesurée en rgb(22, 21, 25). */
export const DARK_CARD_RGB: readonly [number, number, number] = [22, 21, 25];

/** Alpha du fond teinté. L’ancien code collait le suffixe hex « 25 » (37/255). */
const TINT_ALPHA = 0x25 / 255;

export type MemberSwatch = { hex: string; label: string };

/**
 * Teintes lisibles en texte sur la carte sombre (contraste ≥ 4,5:1).
 * Une couleur déjà enregistrée hors palette reste affichée telle quelle.
 */
export const MEMBER_PALETTE: readonly MemberSwatch[] = [
  { hex: "#f43f5e", label: "Rose" },
  { hex: "#f97316", label: "Orange" },
  { hex: "#facc15", label: "Ambre" },
  { hex: "#a3e635", label: "Lime" },
  { hex: "#34d399", label: "Émeraude" },
  { hex: "#2dd4bf", label: "Turquoise" },
  { hex: "#22d3ee", label: "Cyan" },
  { hex: "#38bdf8", label: "Ciel" },
  { hex: "#818cf8", label: "Indigo" },
  { hex: "#a78bfa", label: "Violet" },
  { hex: "#e879f9", label: "Orchidée" },
  { hex: "#f472b6", label: "Magenta" },
];

export const DEFAULT_MEMBER_COLOR = MEMBER_PALETTE[0].hex;

export function parseHexColor(color: string): [number, number, number] | null {
  const match = /^#([\da-fA-F]{6})$/.exec(color.trim());
  if (!match) return null;
  const value = parseInt(match[1], 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function linearChannel(channel: number) {
  const s = channel / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

function luminance(rgb: readonly [number, number, number]) {
  const [r, g, b] = rgb.map(linearChannel) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Rapport WCAG entre la teinte et la carte sombre. */
export function contrastOnDark(color: string) {
  const rgb = parseHexColor(color);
  if (!rgb) return 0;
  const lighter = luminance(rgb);
  const darker = luminance(DARK_CARD_RGB);
  const [hi, lo] = lighter > darker ? [lighter, darker] : [darker, lighter];
  return (hi + 0.05) / (lo + 0.05);
}

export function paletteSwatch(color: string) {
  const rgb = parseHexColor(color);
  if (!rgb) return undefined;
  const hex = "#" + rgb.map((channel) => channel.toString(16).padStart(2, "0")).join("");
  return MEMBER_PALETTE.find((swatch) => swatch.hex === hex);
}

/** Fond teinté et encre, pour n’importe quel #rrggbb, palette ou non. */
export function memberTint(color: string): { background: string; color: string } {
  const rgb = parseHexColor(color);
  if (!rgb) return { background: "transparent", color: "inherit" };
  const [r, g, b] = rgb;
  const hex = "#" + rgb.map((channel) => channel.toString(16).padStart(2, "0")).join("");
  return {
    background: `rgba(${r}, ${g}, ${b}, ${TINT_ALPHA.toFixed(3)})`,
    color: hex,
  };
}
