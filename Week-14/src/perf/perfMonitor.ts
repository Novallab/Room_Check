/**
 * Monitor performa berbasis JavaScript (Task 01).
 *
 *  - FPS (JS)  : dihitung dari jumlah frame requestAnimationFrame per detik.
 *  - Lag       : selisih waktu timer 100 ms dari jadwal (event-loop lag) → tanda JS thread sibuk.
 *  - JS heap   : bila runtime menyediakan (performance.memory / Hermes instrumented stats).
 *
 * CPU dan RAM proses native TIDAK bisa dibaca dari JavaScript — ukur dengan Perf Monitor,
 * Android Studio Profiler, atau `npm run perf:mem` / `npm run perf:cpu` (lihat README).
 *
 * Pola resource: acquire() → release(). Sampler hanya berjalan selama ada yang memakainya,
 * dan semua timer / frame dihentikan saat pengguna terakhir melepaskan (cleanup, Task 03).
 */
export type LiveMetrics = { fps: number; lagMs: number; maxLagMs: number; heapMb: number | null };
export type RunSummary = {
  avgFps: number; minFps: number; avgLagMs: number; maxLagMs: number; heapDeltaMb: number | null; durationS: number;
};

const WINDOW_MS = 500;
const LAG_INTERVAL_MS = 100;

let users = 0;
let rafId: number | null = null;
let lagTimer: ReturnType<typeof setInterval> | null = null;
let frames = 0;
let windowStart = 0;
let lastLagTick = 0;
let lagSum = 0;
let lagCount = 0;
let lagMaxWindow = 0;

let live: LiveMetrics = { fps: 0, lagMs: 0, maxLagMs: 0, heapMb: null };
const listeners = new Set<(m: LiveMetrics) => void>();

type Recording = { startedAt: number; fps: number[]; lag: number[]; maxLag: number; heapStart: number | null };
let recording: Recording | null = null;

export function readHeapMb(): number | null {
  try {
    const g = globalThis as any;
    const m = g.performance?.memory;
    if (m?.usedJSHeapSize) return Math.round((m.usedJSHeapSize / 1048576) * 10) / 10;
    const stats = g.HermesInternal?.getInstrumentedStats?.();
    const bytes = stats?.js_allocatedBytes ?? stats?.js_heapSize;
    if (typeof bytes === 'number' && bytes > 0) return Math.round((bytes / 1048576) * 10) / 10;
  } catch { /* runtime tidak menyediakan */ }
  return null;
}

function frame() {
  frames += 1;
  const now = performance.now();
  const dt = now - windowStart;
  if (dt >= WINDOW_MS) {
    const fps = Math.min(60, Math.round((frames * 1000) / dt));
    const lagMs = lagCount ? lagSum / lagCount : 0;
    live = { fps, lagMs: Math.round(lagMs * 10) / 10, maxLagMs: Math.round(lagMaxWindow), heapMb: readHeapMb() };
    if (recording) {
      recording.fps.push(fps);
      recording.lag.push(lagMs);
      recording.maxLag = Math.max(recording.maxLag, lagMaxWindow);
    }
    frames = 0; windowStart = now; lagSum = 0; lagCount = 0; lagMaxWindow = 0;
    listeners.forEach((l) => l(live));
  }
  rafId = requestAnimationFrame(frame);
}

function lagTick() {
  const now = performance.now();
  const drift = Math.max(0, now - lastLagTick - LAG_INTERVAL_MS);
  lastLagTick = now;
  lagSum += drift; lagCount += 1; lagMaxWindow = Math.max(lagMaxWindow, drift);
}

function start() {
  frames = 0; lagSum = 0; lagCount = 0; lagMaxWindow = 0;
  windowStart = performance.now(); lastLagTick = windowStart;
  rafId = requestAnimationFrame(frame);
  lagTimer = setInterval(lagTick, LAG_INTERVAL_MS);
}

function stop() {
  if (rafId !== null) cancelAnimationFrame(rafId);
  if (lagTimer !== null) clearInterval(lagTimer);
  rafId = null; lagTimer = null;
}

/** Mulai (atau ikut) sampling. Kembalikan fungsi release() yang WAJIB dipanggil saat selesai. */
export function acquireSampler(): () => void {
  users += 1;
  if (users === 1) start();
  let released = false;
  return () => {
    if (released) return;
    released = true;
    users -= 1;
    if (users === 0) stop();
  };
}

export function subscribeLive(fn: (m: LiveMetrics) => void): () => void {
  listeners.add(fn);
  fn(live);
  return () => { listeners.delete(fn); };
}

export const isSamplerRunning = () => users > 0;

export function startRecording() {
  recording = { startedAt: performance.now(), fps: [], lag: [], maxLag: 0, heapStart: readHeapMb() };
}
export function cancelRecording() { recording = null; }

export function stopRecording(): RunSummary {
  const r = recording;
  recording = null;
  if (!r || r.fps.length === 0) return { avgFps: 0, minFps: 0, avgLagMs: 0, maxLagMs: 0, heapDeltaMb: null, durationS: 0 };
  const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
  const heapEnd = readHeapMb();
  return {
    avgFps: Math.round(mean(r.fps) * 10) / 10,
    minFps: Math.min(...r.fps),
    avgLagMs: Math.round(mean(r.lag) * 10) / 10,
    maxLagMs: Math.round(r.maxLag),
    heapDeltaMb: r.heapStart !== null && heapEnd !== null ? Math.round((heapEnd - r.heapStart) * 10) / 10 : null,
    durationS: Math.round((performance.now() - r.startedAt) / 100) / 10,
  };
}
