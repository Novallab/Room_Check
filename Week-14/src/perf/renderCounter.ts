import type { ProfilerOnRenderCallback } from 'react';

/**
 * Penghitung render (Task 02: "Komponen re-render diidentifikasi").
 *  - rows    : berapa kali komponen baris dirender (dihitung manual di dalam komponen)
 *  - commits : berapa kali React meng-commit pembaruan (dari <Profiler>)
 *  - renderMs: total waktu render (actualDuration dari <Profiler>)
 * Catatan: <Profiler> hanya aktif pada build development / profiling.
 */
let rows = 0;
let commits = 0;
let renderMs = 0;

export const countRowRender = () => { rows += 1; };

export const onProfile: ProfilerOnRenderCallback = (_id, _phase, actualDuration) => {
  commits += 1;
  renderMs += actualDuration;
};

export const resetCounters = () => { rows = 0; commits = 0; renderMs = 0; };
export const getCounters = () => ({ rows, commits, renderMs: Math.round(renderMs * 10) / 10 });
