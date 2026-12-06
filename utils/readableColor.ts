/**
 * Display-only contrast fix for user-picked colours (category swatches).
 * Several swatches - sapphire, violet, plum, olive, forest... - nearly vanish
 * when drawn as an icon on a dark card. This lifts such a colour toward white
 * just enough to reach a minimum contrast against the given background.
 * The stored colour is never changed; callers only use the result to draw.
 *
 * Always returns #RRGGBB (6 digits) so callers can keep appending an alpha
 * suffix, e.g. `${color}2E`. Anything it can't parse is returned unchanged.
 */

const MIN_CONTRAST = 3; // WCAG minimum for icons / graphical objects

function parseHex(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  let h = m[1];
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

function toHex([r, g, b]: [number, number, number]) {
  return `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

function luminance([r, g, b]: [number, number, number]) {
  const lin = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrast(a: [number, number, number], b: [number, number, number]) {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

export function readableOn(color: string, background: string): string {
  const fg = parseHex(color);
  const bg = parseHex(background);
  if (!fg || !bg) return color;
  if (contrast(fg, bg) >= MIN_CONTRAST) return toHex(fg);

  // Mix toward white in small steps; stop at the first readable mix so the
  // colour keeps as much of its hue as possible.
  for (let t = 0.1; t <= 0.8; t += 0.1) {
    const mixed: [number, number, number] = [
      fg[0] + (255 - fg[0]) * t,
      fg[1] + (255 - fg[1]) * t,
      fg[2] + (255 - fg[2]) * t,
    ];
    if (contrast(mixed, bg) >= MIN_CONTRAST) return toHex(mixed);
  }
  return toHex([fg[0] + (255 - fg[0]) * 0.8, fg[1] + (255 - fg[1]) * 0.8, fg[2] + (255 - fg[2]) * 0.8]);
}
