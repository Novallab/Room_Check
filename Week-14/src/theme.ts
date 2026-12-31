// =====================================================================================
// TEMA (Week 12 · preferensi tersimpan: Terang / Gelap)
// =====================================================================================
export type ThemeMode = 'terang' | 'gelap';

const LIGHT = {
  primary: '#1E40AF', dark: '#1E3A8A', soft: '#DBEAFE', bg: '#F1F5F9', card: '#FFFFFF',
  text: '#0F172A', muted: '#475569', line: '#CBD5E1', accent: '#1E40AF',
};
const DARK: typeof LIGHT = {
  primary: '#2F6BEB', dark: '#BBD0FF', soft: '#1B2B52', bg: '#0B1220', card: '#131E33',
  text: '#E5EAF3', muted: '#9AA8BF', line: '#2B3A55', accent: '#6EA0FF',
};

/** Palet aktif. Objek ini diubah di tempat (Object.assign) agar semua import tetap membaca nilai terbaru. */
export const C: typeof LIGHT = { ...LIGHT };

let mode: ThemeMode = 'terang';
let version = 0;
export const getThemeMode = (): ThemeMode => mode;

export function setThemeMode(next: ThemeMode) {
  if (next === mode) return;
  mode = next;
  version += 1;
  Object.assign(C, next === 'gelap' ? DARK : LIGHT);
}

// ---- Konversi warna terang → gelap untuk literal hex di seluruh aplikasi ----
const OVERRIDE: Record<string, string> = {
  '#ffffff': DARK.card, '#fff': DARK.card, '#f1f5f9': DARK.bg, '#f8fafc': '#16233B', '#e2e8f0': '#24324D',
  '#eef2f7': '#1B2A45', '#0f172a': DARK.text, '#475569': DARK.muted, '#64748b': '#8A9AB5', '#334155': '#C3CEDF',
  '#cbd5e1': DARK.line, '#1e40af': DARK.primary, '#1e3a8a': DARK.dark, '#dbeafe': DARK.soft,
};
const cache: Record<string, string> = {};

function hexToRgb(h: string): [number, number, number] {
  let x = h.replace('#', '');
  if (x.length === 3) x = x.split('').map((c) => c + c).join('');
  return [parseInt(x.slice(0, 2), 16), parseInt(x.slice(2, 4), 16), parseInt(x.slice(4, 6), 16)];
}
function toHex(r: number, g: number, b: number) {
  return '#' + [r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('').toUpperCase();
}
function invertLightness(hex: string): string {
  const [r, g, b] = hexToRgb(hex).map((v) => v / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, sat = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    sat = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h /= 6;
  }
  const nl = Math.max(0.1, Math.min(0.9, 1 - l));
  const ns = sat * 0.85;
  const q = nl < 0.5 ? nl * (1 + ns) : nl + ns - nl * ns;
  const p = 2 * nl - q;
  const f = (tt: number) => {
    let x = tt; if (x < 0) x += 1; if (x > 1) x -= 1;
    return x < 1 / 6 ? p + (q - p) * 6 * x : x < 1 / 2 ? q : x < 2 / 3 ? p + (q - p) * (2 / 3 - x) * 6 : p;
  };
  return ns === 0 ? toHex(nl * 255, nl * 255, nl * 255) : toHex(f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255);
}

/** Warna sesuai tema aktif. Mode terang → hex apa adanya. Mode gelap → padanan gelap. */
export function T(hex: string): string {
  if (mode === 'terang') return hex;
  const key = hex.toLowerCase();
  if (OVERRIDE[key]) return OVERRIDE[key];
  return (cache[key] ??= invertLightness(hex));
}

/**
 * Objek (mis. StyleSheet) yang nilainya dihitung ulang setiap tema berubah.
 * Dipakai untuk style / konstanta tingkat-modul yang berisi warna.
 */
export function themed<O extends object>(factory: () => O): O {
  let built: O | null = null;
  let ver = -1;
  const get = (): O => {
    if (built === null || ver !== version) { built = factory(); ver = version; }
    return built;
  };
  return new Proxy({} as O, {
    get: (_t, k) => (get() as any)[k],
    has: (_t, k) => k in get(),
    ownKeys: () => Reflect.ownKeys(get()),
    getOwnPropertyDescriptor: (_t, k) => ({ enumerable: true, configurable: true, value: (get() as any)[k] }),
  });
}
