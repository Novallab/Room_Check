/**
 * Pencatat resource aktif untuk demo Memory Leak (Task 03).
 * Setiap resource yang dibuat (timer / listener / request) didaftarkan lewat track().
 * track() mengembalikan release(): panggil saat cleanup → resource dilepas & hitungan turun.
 * Resource yang TIDAK pernah di-release akan tetap terhitung = "bocor".
 */
export type ResourceKind = 'timer' | 'listener' | 'request';
export type ResourceSnapshot = { timer: number; listener: number; request: number; total: number; retainedKb: number };

type Entry = { kind: ResourceKind; dispose: () => void; bytes: number };
const entries = new Map<number, Entry>();
const subs = new Set<() => void>();
let seq = 0;
let cached: ResourceSnapshot = { timer: 0, listener: 0, request: 0, total: 0, retainedKb: 0 };

function emit() {
  const c: ResourceSnapshot = { timer: 0, listener: 0, request: 0, total: 0, retainedKb: 0 };
  let bytes = 0;
  entries.forEach((e) => { c[e.kind] += 1; c.total += 1; bytes += e.bytes; });
  c.retainedKb = Math.round(bytes / 1024);
  cached = c;
  subs.forEach((f) => f());
}

export function track(kind: ResourceKind, dispose: () => void, bytes = 0): () => void {
  const id = ++seq;
  entries.set(id, { kind, dispose, bytes });
  emit();
  return () => {
    const e = entries.get(id);
    if (!e) return;
    entries.delete(id);
    try { e.dispose(); } catch { /* sudah dilepas */ }
    emit();
  };
}

/** Tombol darurat demo: hentikan semua resource yang masih tercatat. */
export function disposeAll() {
  entries.forEach((e) => { try { e.dispose(); } catch { /* abaikan */ } });
  entries.clear();
  emit();
}

export const subscribeResources = (fn: () => void) => { subs.add(fn); return () => { subs.delete(fn); }; };
export const getResourceSnapshot = () => cached;
