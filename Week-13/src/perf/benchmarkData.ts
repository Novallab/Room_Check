import { RoomStatus } from '../shared';

export type Item = { id: string; title: string; status: RoomStatus; seed: number };
export type ScoredItem = Item & { score: number };

export const ITEM_COUNT = 250;
export const TICK_MS = 150;
export const RUN_MS = 6000;
export const ROW_HEIGHT = 56;
export const ROW_GAP = 8;

const STATUSES: RoomStatus[] = ['Terisi', 'Kosong', 'Perlu Dibersihkan', 'Rusak'];

export const DATA: Item[] = Array.from({ length: ITEM_COUNT }, (_, i) => ({
  id: String(i + 1),
  title: `Kamar ${String.fromCharCode(65 + (i % 6))}${String(i + 1).padStart(3, '0')}`,
  status: STATUSES[i % 4],
  seed: (i * 7919) % 1000,
}));

/** Perhitungan berat (simulasi "heavy computation"): skor prioritas per kamar. */
export function heavyScore(seed: number): number {
  let x = seed + 1;
  for (let i = 0; i < 4000; i++) x = (x * 1103515245 + 12345) % 2147483648;
  return x % 1000;
}

export const scoreAndSort = (items: Item[]): ScoredItem[] =>
  items.map((d) => ({ ...d, score: heavyScore(d.seed) })).sort((a, b) => b.score - a.score);
