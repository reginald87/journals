type Rgb = { r: number; g: number; b: number };

function parseHex(value: string): Rgb | null {
  const hex = value.replace(/^#/, "");
  if (hex.length === 3) {
    return {
      r: Number.parseInt(hex[0] + hex[0], 16),
      g: Number.parseInt(hex[1] + hex[1], 16),
      b: Number.parseInt(hex[2] + hex[2], 16),
    };
  }
  if (hex.length === 6) {
    return {
      r: Number.parseInt(hex.slice(0, 2), 16),
      g: Number.parseInt(hex.slice(2, 4), 16),
      b: Number.parseInt(hex.slice(4, 6), 16),
    };
  }
  return null;
}

function parseRgb(value: string): Rgb | null {
  const match = value.match(
    /^rgba?\(\s*([\d.]+)\s*[, ]\s*([\d.]+)\s*[, ]\s*([\d.]+)/i,
  );
  if (!match) return null;
  const [r, g, b] = match.slice(1, 4).map(Number);
  if ([r, g, b].some((channel) => !Number.isFinite(channel))) return null;
  return {
    r: Math.min(255, Math.max(0, r)),
    g: Math.min(255, Math.max(0, g)),
    b: Math.min(255, Math.max(0, b)),
  };
}

export function parseColor(value: string | null | undefined): Rgb | null {
  if (!value) return null;
  const input = value.trim().toLowerCase();
  if (!input) return null;
  if (input.startsWith("#")) return parseHex(input);
  if (input.startsWith("rgb")) return parseRgb(input);
  return null;
}

function linearChannel(channel: number) {
  const value = channel / 255;
  return value <= 0.04045
    ? value / 12.92
    : ((value + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(color: Rgb) {
  return (
    0.2126 * linearChannel(color.r) +
    0.7152 * linearChannel(color.g) +
    0.0722 * linearChannel(color.b)
  );
}

export function contrastRatio(
  foreground: string | Rgb | null | undefined,
  background: string | Rgb | null | undefined,
) {
  const fg = typeof foreground === "string" ? parseColor(foreground) : foreground;
  const bg = typeof background === "string" ? parseColor(background) : background;
  if (!fg || !bg) return 0;

  const light = Math.max(relativeLuminance(fg), relativeLuminance(bg));
  const dark = Math.min(relativeLuminance(fg), relativeLuminance(bg));
  return (light + 0.05) / (dark + 0.05);
}

export function readableInk(
  background: string | null | undefined,
  options: { light?: string; dark?: string } = {},
) {
  const light = options.light ?? "#ffffff";
  const dark = options.dark ?? "#101010";
  const bg = parseColor(background);
  if (!bg) return light;

  return contrastRatio(light, bg) >= contrastRatio(dark, bg) ? light : dark;
}

export function readableAccent(
  background: string | null | undefined,
  accent: string | null | undefined,
  minimum = 3,
) {
  const bg = parseColor(background);
  const accentColor = parseColor(accent);
  if (!bg || !accentColor) return readableInk(background);

  return contrastRatio(accentColor, bg) >= minimum
    ? accent!
    : readableInk(background);
}
