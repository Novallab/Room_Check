export type ApiErrorKind = 'offline' | 'timeout' | 'client' | 'server' | 'invalid' | 'unknown';

export interface ApiErrorInfo {
  kind: ApiErrorKind;
  title: string;
  message: string;
  statusCode?: number;
}

/**
 * Pesan UI standar Sprint 12 (Error handling) — jelas, aman, dan memberi langkah berikutnya.
 * Tidak memuat stack trace, URL internal, atau detail server.
 */
export const UI_MESSAGES = {
  network: { title: 'Koneksi bermasalah.', message: 'Periksa jaringan lalu coba lagi.' },
  api: { title: 'Layanan sedang bermasalah.', message: 'Silakan coba kembali.' },
  invalid: { title: 'Data belum dapat ditampilkan.', message: 'Coba muat ulang.' },
  unexpected: { title: 'Terjadi kendala.', message: 'Silakan kembali atau coba lagi.' },
} as const;

export class ApiError extends Error implements ApiErrorInfo {
  kind: ApiErrorKind;
  title: string;
  statusCode?: number;

  constructor(title: string, message: string, kind: ApiErrorKind, statusCode?: number) {
    super(message);
    this.name = 'ApiError';
    this.title = title;
    this.kind = kind;
    this.statusCode = statusCode;
  }
}

/** Fabrik error sesuai 4 skenario di materi: network timeout, API failure, invalid response. */
export const networkError = (kind: 'offline' | 'timeout' = 'offline') =>
  new ApiError(UI_MESSAGES.network.title, UI_MESSAGES.network.message, kind);
export const apiFailure = (statusCode?: number) =>
  new ApiError(UI_MESSAGES.api.title, UI_MESSAGES.api.message, statusCode && statusCode < 500 ? 'client' : 'server', statusCode);
export const invalidResponse = () =>
  new ApiError(UI_MESSAGES.invalid.title, UI_MESSAGES.invalid.message, 'invalid');

/** Klasifikasi: ubah error apa pun menjadi info yang aman ditampilkan ke pengguna. */
export function parseError(err: unknown): ApiErrorInfo {
  if (err instanceof ApiError) {
    return { kind: err.kind, title: err.title, message: err.message, statusCode: err.statusCode };
  }

  const msg = err instanceof Error ? err.message : String(err || '');
  const name = err instanceof Error ? err.name : '';

  if (name === 'AbortError' || /timeout|timed out/i.test(msg)) {
    return { kind: 'timeout', ...UI_MESSAGES.network };
  }
  if (/network request failed|failed to fetch|network error|offline|internet/i.test(msg)) {
    return { kind: 'offline', ...UI_MESSAGES.network };
  }
  if (name === 'SyntaxError') {
    return { kind: 'invalid', ...UI_MESSAGES.invalid }; // JSON rusak / bukan JSON
  }
  return { kind: 'unknown', ...UI_MESSAGES.api };
}
