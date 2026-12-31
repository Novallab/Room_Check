/**
 * Startup time (slide 2): waktu dari JS bundle mulai dievaluasi sampai UI pertama siap dipakai.
 * File ini di-import PALING AWAL di App.tsx supaya `jsStartAt` tercatat sedini mungkin.
 */
export const jsStartAt = Date.now();
let readyAt: number | null = null;

/** Panggil saat UI utama siap (setelah hydration). Hanya nilai pertama yang dipakai. */
export function markReady(): number {
  if (readyAt === null) readyAt = Date.now();
  return readyAt - jsStartAt;
}
export const getStartupMs = (): number | null => (readyAt === null ? null : readyAt - jsStartAt);
