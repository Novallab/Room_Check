import { API_URL } from './config';
import { ApiError, apiFailure, invalidResponse, networkError } from './apiError';
import { IS_PRODUCTION } from './env';
import { log } from './logger';
import { ROOMS, Room, RoomStatus } from './shared';

// DTO: bentuk data apa adanya dari server (GET /rooms)
export type RoomDTO = {
  id: number;
  nama_kamar: string;
  tipe: string;
  status: 'terisi' | 'kosong' | 'perlu_dibersihkan' | 'rusak';
  penghuni: string | null;
  created_at?: string;
  updated_at?: string;
};

/** Dilempar saat request sengaja dibatalkan (layar ditinggalkan / request baru menggantikan). Bukan error pengguna. */
export class RequestCancelled extends Error {
  constructor() { super('Request dibatalkan'); this.name = 'RequestCancelled'; }
}

/** Menunggu `ms` milidetik; timer dibersihkan & promise ditolak bila signal dibatalkan (tanpa timer tertinggal). */
function wait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new RequestCancelled());
    const onAbort = () => { clearTimeout(t); reject(new RequestCancelled()); };
    const t = setTimeout(() => { signal?.removeEventListener('abort', onAbort); resolve(); }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

export type DemoSimulationMode = 'normal' | 'offline' | 'timeout' | '404' | '500' | 'empty' | 'invalid';

const STATUS_MAP: Record<RoomDTO['status'], RoomStatus> = {
  terisi: 'Terisi',
  kosong: 'Kosong',
  perlu_dibersihkan: 'Perlu Dibersihkan',
  rusak: 'Rusak',
};

export const mapRoom = (d: RoomDTO): Room => ({
  id: String(d.id),
  no: d.nama_kamar,
  type: d.tipe,
  status: STATUS_MAP[d.status],
  tenant: d.penghuni ?? undefined,
});

/** Validasi satu item DTO. Field wajib: id, nama_kamar, status dikenal. Field opsional ditangani aman. */
function isValidRoomDTO(x: unknown): x is RoomDTO {
  if (typeof x !== 'object' || x === null) return false;
  const o = x as Record<string, unknown>;
  return (
    (typeof o.id === 'number' || (typeof o.id === 'string' && o.id.length > 0)) &&
    typeof o.nama_kamar === 'string' && o.nama_kamar.trim().length > 0 &&
    typeof o.status === 'string' && o.status in STATUS_MAP &&
    (o.tipe === undefined || typeof o.tipe === 'string') &&
    (o.penghuni === undefined || o.penghuni === null || typeof o.penghuni === 'string')
  );
}

/**
 * Invalid response (Sprint 12): data divalidasi SEBELUM dipakai.
 *  - Bukan array / semua item rusak  → ApiError 'invalid' (tampil "Data belum dapat ditampilkan")
 *  - Sebagian item rusak              → item rusak dibuang, sisanya tetap tampil (degradasi aman)
 */
export function parseRoomsPayload(payload: unknown): Room[] {
  if (!Array.isArray(payload)) throw invalidResponse();
  if (payload.length === 0) return [];
  const valid = payload.filter(isValidRoomDTO);
  if (valid.length === 0) throw invalidResponse();
  if (valid.length < payload.length) {
    log.warn('rooms.payload.partial', { diterima: payload.length, valid: valid.length });
  }
  return valid.map((d) => mapRoom({ ...d, tipe: d.tipe ?? '-' }));
}

/** Normalisasi URL agar aman bila lupa menuliskan prefix 'http://' (production wajib HTTPS, lihat env.ts). */
function getNormalizedBaseUrl(): string {
  const trimmed = (API_URL || '').trim();
  if (!trimmed) return 'http://localhost:3000';
  if (/^https?:\/\//i.test(trimmed)) return trimmed.replace(/\/+$/, '');
  return `${IS_PRODUCTION ? 'https' : 'http'}://${trimmed.replace(/\/+$/, '')}`;
}

/**
 * Mengambil daftar kamar dengan penanganan error Sprint 05 + Sprint 12:
 *   Detect → Classify → Inform → Recover (retry ada di ApiStateView).
 * Skenario: network timeout, API failure (4xx/5xx), invalid response.
 */
export async function fetchRooms(simulationMode: DemoSimulationMode = 'normal', externalSignal?: AbortSignal): Promise<Room[]> {
  // Mode simulasi hanya tersedia di luar production
  const sim = IS_PRODUCTION ? 'normal' : simulationMode;

  if (sim === 'offline') { await wait(800, externalSignal); throw networkError('offline'); }
  if (sim === 'timeout') { await wait(1500, externalSignal); throw networkError('timeout'); }
  if (sim === '404') {
    await wait(800, externalSignal);
    throw new ApiError('Data tidak ditemukan', 'Data yang Anda cari tidak tersedia.', 'client', 404);
  }
  if (sim === '500') { await wait(800, externalSignal); throw apiFailure(500); }
  if (sim === 'empty') { await wait(600, externalSignal); return []; }
  if (sim === 'invalid') {
    await wait(700, externalSignal);
    return parseRoomsPayload({ data: 'bukan-array' }); // melewati jalur validasi yang sama dengan data nyata
  }

  const baseUrl = getNormalizedBaseUrl();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 10000); // batas waktu 10 detik
  const onExternalAbort = () => ctrl.abort();           // pembatalan dari luar (cleanup / request baru)
  if (externalSignal?.aborted) ctrl.abort();
  externalSignal?.addEventListener('abort', onExternalAbort, { once: true });

  try {
    const res = await fetch(`${baseUrl}/rooms`, { headers: { Accept: 'application/json' }, signal: ctrl.signal });

    if (!res.ok) {
      log.warn('rooms.http.error', { status: res.status });
      if (res.status === 401) throw new ApiError('Belum terautentikasi', 'Sesi telah berakhir. Silakan masuk kembali.', 'client', 401);
      if (res.status === 403) throw new ApiError('Akses ditolak', 'Anda tidak memiliki izin untuk melihat daftar ini.', 'client', 403);
      if (res.status === 404) throw new ApiError('Data tidak ditemukan', 'Data yang Anda cari tidak tersedia.', 'client', 404);
      throw apiFailure(res.status);
    }

    let payload: unknown;
    try {
      payload = await res.json();
    } catch {
      throw invalidResponse(); // body bukan JSON (mis. halaman error HTML dari proxy)
    }
    return parseRoomsPayload(payload);
  } catch (err: any) {
    if (err instanceof ApiError || err instanceof RequestCancelled) throw err;
    if (externalSignal?.aborted) throw new RequestCancelled();
    if (err?.name === 'AbortError') throw networkError('timeout');
    throw networkError('offline'); // TypeError / network request failed
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener('abort', onExternalAbort); // cleanup listener
  }
}
