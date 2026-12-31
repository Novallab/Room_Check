import { DEBUG_MODE } from './env';

/**
 * Logging terkontrol (Sprint 12 · "Log tidak menampilkan token atau data sensitif").
 *  - debug/info : hanya saat DEBUG_MODE (tidak pernah di production)
 *  - warn/error : selalu, tetapi SELALU disanitasi dan tanpa stack trace di production
 * Semua nilai melewati sanitize(): kunci sensitif disamarkan dan pola token dihapus dari teks.
 */
const SENSITIVE_KEY = /(token|password|passwd|secret|authorization|api[-_]?key|cookie|session|credential)/i;
const PATTERNS: [RegExp, string][] = [
  [/Expo(?:nent)?PushToken\[[^\]]+\]/g, 'ExponentPushToken[***]'],
  [/Bearer\s+[A-Za-z0-9._~+/-]+=*/gi, 'Bearer ***'],
  [/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{5,}/g, '[jwt-disamarkan]'],
];

export function sanitize(value: unknown, depth = 0): unknown {
  if (value == null) return value;
  if (typeof value === 'string') return PATTERNS.reduce((s, [re, to]) => s.replace(re, to), value).slice(0, 300);
  if (typeof value !== 'object') return value;
  if (value instanceof Error) {
    return { name: value.name, message: sanitize(value.message), ...(DEBUG_MODE && value.stack ? { stack: sanitize(value.stack) } : {}) };
  }
  if (depth >= 3) return '[…]';
  if (Array.isArray(value)) return value.slice(0, 10).map((v) => sanitize(v, depth + 1));
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    out[k] = SENSITIVE_KEY.test(k) ? '[disamarkan]' : sanitize(v, depth + 1);
  }
  return out;
}

const emit = (level: 'debug' | 'info' | 'warn' | 'error', event: string, data?: unknown) => {
  const line = `[RoomCheck] ${event}`;
  const payload = data === undefined ? undefined : sanitize(data);
  // eslint-disable-next-line no-console
  const fn = level === 'debug' || level === 'info' ? console.log : level === 'warn' ? console.warn : console.error;
  payload === undefined ? fn(line) : fn(line, payload);
};

export const log = {
  debug: (event: string, data?: unknown) => { if (DEBUG_MODE) emit('debug', event, data); },
  info: (event: string, data?: unknown) => { if (DEBUG_MODE) emit('info', event, data); },
  warn: (event: string, data?: unknown) => emit('warn', event, data),
  error: (event: string, data?: unknown) => emit('error', event, data),
};
