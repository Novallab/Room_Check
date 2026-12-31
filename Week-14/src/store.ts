import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { HIST0, Inspection, REPORTS0, Report, ThemeMode } from './shared';

/**
 * GLOBAL STATE (Task 01) + PERSISTENCE (Task 02) — Zustand + AsyncStorage.
 *
 * Satu sumber data untuk Home, Profil, Pengaturan, Riwayat, dan Laporan.
 * Data yang dipersistenkan: profil, pengaturan, tab terakhir, riwayat, laporan.
 * TIDAK disimpan di sini: token login (tetap di SecureStore), push token, data kamar (server state).
 */
/** Catatan kesiapan rilis (Sprint 12): status + bukti per kriteria, dan daftar bug yang ditemukan. */
export type CheckStatus = 'belum' | 'lulus' | 'gagal';
export type CheckRecord = { status: CheckStatus; evidence: string; at?: string };
export type BugSeverity = 'Kritis' | 'Sedang' | 'Ringan';
export type Bug = { id: string; text: string; severity: BugSeverity; at: string };
export type ReleaseState = { checks: Record<string, CheckRecord>; bugs: Bug[] };
export const DEFAULT_RELEASE: ReleaseState = { checks: {}, bugs: [] };

export type TabKey = 'home' | 'rooms' | 'reports' | 'history' | 'sensor' | 'notifications' | 'profile' | 'perf';
export type InspectionType = 'Rutin' | 'Check-in' | 'Check-out';

export type Profile = { name: string; role: string };
/** Status akun (slide Week 12: "nama dan status akun dibaca oleh Home, Profile, dan Settings"). Hanya penanda sesi — TANPA token. */
export type Account = { loggedIn: boolean };
export type Settings = {
  defaultInspectionType: InspectionType;
  showDemoSwitcher: boolean;
  refreshOnForeground: boolean;
  /** Preferensi tampilan (Week 12 slide 5: "Preferensi tema Terang / Gelap") — tersimpan. */
  theme: ThemeMode;
};

/** Hasil satu pengukuran performa (Sprint 11). cpuPct & ramMb diisi manual dari adb / Profiler. */
export type PerfRecord = {
  at: string; durationS: number;
  avgFps: number; minFps: number; avgLagMs: number; maxLagMs: number;
  rowRenders: number; commits: number; renderMs: number;
  heapDeltaMb: number | null;
  cpuPct: number | null; ramMb: number | null;
};
export type PerfState = { baseline: PerfRecord | null; after: PerfRecord | null };
export const DEFAULT_PERF: PerfState = { baseline: null, after: null };

export const DEFAULT_ACCOUNT: Account = { loggedIn: false };
export const DEFAULT_PROFILE: Profile = { name: 'Petugas RoomCheck', role: 'Petugas Inspeksi' };
export const DEFAULT_SETTINGS: Settings = {
  defaultInspectionType: 'Rutin',
  showDemoSwitcher: true,
  refreshOnForeground: true,
  theme: 'terang',
};

type AppStore = {
  profile: Profile;
  account: Account;
  settings: Settings;
  lastTab: TabKey;
  history: Inspection[];
  reports: Report[];
  perf: PerfState;
  release: ReleaseState;

  setProfile: (p: Partial<Profile>) => void;
  signIn: () => void;
  signOut: () => void;
  setSettings: (s: Partial<Settings>) => void;
  setLastTab: (t: TabKey) => void;
  addInspection: (i: Inspection) => void;
  addReports: (r: Report[]) => void;
  setPerfRecord: (kind: keyof PerfState, rec: PerfRecord) => void;
  patchPerfRecord: (kind: keyof PerfState, patch: Partial<PerfRecord>) => void;
  clearPerf: () => void;
  setCheck: (id: string, rec: CheckRecord) => void;
  addBug: (b: Bug) => void;
  removeBug: (id: string) => void;
  clearRelease: () => void;
  resetAll: () => Promise<void>;
};

export const STORAGE_KEY = 'roomcheck-app-v1';

export const useAppStore = create<AppStore>()(
  persist(
    (set) => ({
      profile: DEFAULT_PROFILE,
      account: DEFAULT_ACCOUNT,
      settings: DEFAULT_SETTINGS,
      lastTab: 'home',
      history: HIST0,
      reports: REPORTS0,
      perf: DEFAULT_PERF,
      release: DEFAULT_RELEASE,

      setProfile: (p) => set((st) => ({ profile: { ...st.profile, ...p } })),
      signIn: () => set({ account: { loggedIn: true } }),
      signOut: () => set({ account: { loggedIn: false } }),
      setSettings: (s) => set((st) => ({ settings: { ...st.settings, ...s } })),
      setLastTab: (t) => set({ lastTab: t }),
      addInspection: (i) => set((st) => ({ history: [i, ...st.history] })),
      addReports: (r) => set((st) => ({ reports: [...r, ...st.reports] })),
      setPerfRecord: (kind, rec) => set((st) => ({ perf: { ...st.perf, [kind]: rec } })),
      patchPerfRecord: (kind, patch) =>
        set((st) => (st.perf[kind] ? { perf: { ...st.perf, [kind]: { ...st.perf[kind]!, ...patch } } } : st)),
      clearPerf: () => set({ perf: DEFAULT_PERF }),
      setCheck: (id, rec) => set((st) => ({ release: { ...st.release, checks: { ...st.release.checks, [id]: rec } } })),
      addBug: (b) => set((st) => ({ release: { ...st.release, bugs: [b, ...st.release.bugs] } })),
      removeBug: (id) => set((st) => ({ release: { ...st.release, bugs: st.release.bugs.filter((x) => x.id !== id) } })),
      clearRelease: () => set({ release: DEFAULT_RELEASE }),
      resetAll: async () => {
        set({ profile: DEFAULT_PROFILE, account: DEFAULT_ACCOUNT, settings: DEFAULT_SETTINGS, lastTab: 'home', history: HIST0, reports: REPORTS0, perf: DEFAULT_PERF, release: DEFAULT_RELEASE });
        await useAppStore.persist.clearStorage();
      },
    }),
    {
      name: STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      // Simpan hanya data (bukan fungsi) yang memang perlu bertahan setelah restart.
      partialize: (st) => ({
        profile: st.profile,
        account: st.account,
        settings: st.settings,
        lastTab: st.lastTab,
        history: st.history,
        reports: st.reports,
        perf: st.perf,
        release: st.release,
      }),
      // Gabungkan data tersimpan dengan default agar field baru di versi berikutnya tidak undefined.
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<AppStore>;
        return {
          ...current,
          ...p,
          profile: { ...current.profile, ...(p.profile ?? {}) },
          account: { ...current.account, ...(p.account ?? {}) },
          settings: { ...current.settings, ...(p.settings ?? {}) },
          perf: { ...current.perf, ...(p.perf ?? {}) },
          release: { ...current.release, ...(p.release ?? {}) },
        };
      },
    }
  )
);

/** true setelah data tersimpan selesai dimuat dari AsyncStorage (hydration). */
export function useHydrated() {
  const [hydrated, setHydrated] = useState(useAppStore.persist.hasHydrated());
  useEffect(() => {
    const off = useAppStore.persist.onFinishHydration(() => setHydrated(true));
    setHydrated(useAppStore.persist.hasHydrated());
    return off;
  }, []);
  return hydrated;
}

export const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0].toUpperCase()).join('') || 'RC';
