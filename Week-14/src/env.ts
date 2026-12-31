import Constants from 'expo-constants';

/**
 * Konfigurasi runtime (Sprint 12). Satu pintu untuk semua pembacaan environment.
 *
 *   EXPO_PUBLIC_API_URL → di-inline oleh Expo saat bundling (harus ditulis persis seperti di bawah)
 *   APP_ENV, DEBUG_MODE → dibaca app.config.js lalu disalurkan lewat `extra`
 *
 * Nilai-nilai ini ikut terbundel ke aplikasi → bukan tempat menyimpan secret.
 */
export type AppEnv = 'development' | 'preview' | 'production';

const extra = (Constants.expoConfig?.extra ?? {}) as { appEnv?: string; debugMode?: boolean };

export const APP_ENV: AppEnv =
  extra.appEnv === 'production' || extra.appEnv === 'preview' ? extra.appEnv : 'development';
export const IS_PRODUCTION = APP_ENV === 'production';
/** Debug hanya mungkin aktif di luar production, walau variabel salah diisi. */
export const DEBUG_MODE = !IS_PRODUCTION && extra.debugMode === true;

const FALLBACK_DEV_API = 'http://192.168.1.29:3000';
const rawApiUrl = (process.env.EXPO_PUBLIC_API_URL ?? '').trim();
export const API_URL = rawApiUrl || (IS_PRODUCTION ? '' : FALLBACK_DEV_API);

export const apiHost = (): string => {
  const m = API_URL.match(/^[a-z]+:\/\/([^/]+)/i);
  return m ? m[1] : API_URL || '(belum diatur)';
};

/** Temuan konfigurasi yang harus diperbaiki sebelum rilis. Kosong = aman. */
export function getConfigIssues(): string[] {
  const issues: string[] = [];
  if (IS_PRODUCTION) {
    if (!API_URL) issues.push('EXPO_PUBLIC_API_URL belum diatur untuk production.');
    else if (!/^https:\/\//i.test(API_URL)) issues.push('API production harus memakai HTTPS.');
    if (/example\.com/i.test(API_URL)) issues.push('API production masih memakai alamat contoh (example.com).');
    if (/localhost|127\.0\.0\.1|192\.168\.|10\.\d+\.\d+\.\d+/.test(API_URL)) issues.push('API production menunjuk alamat lokal.');
  }
  return issues;
}
