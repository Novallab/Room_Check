import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { HIST0, Inspection, REPORTS0, Report } from './shared';

/**
 * GLOBAL STATE (Task 01) + PERSISTENCE (Task 02) — Zustand + AsyncStorage.
 *
 * Satu sumber data untuk Home, Profil, Pengaturan, Riwayat, dan Laporan.
 * Data yang dipersistenkan: profil, pengaturan, tab terakhir, riwayat, laporan.
 * TIDAK disimpan di sini: token login (tetap di SecureStore), push token, data kamar (server state).
 */
export type TabKey = 'home' | 'rooms' | 'reports' | 'history' | 'sensor' | 'notifications' | 'profile';
export type InspectionType = 'Rutin' | 'Check-in' | 'Check-out';

export type Profile = { name: string; role: string };
export type Settings = {
  defaultInspectionType: InspectionType;
  showDemoSwitcher: boolean;
  refreshOnForeground: boolean;
};

export const DEFAULT_PROFILE: Profile = { name: 'Petugas RoomCheck', role: 'Petugas Inspeksi' };
export const DEFAULT_SETTINGS: Settings = {
  defaultInspectionType: 'Rutin',
  showDemoSwitcher: true,
  refreshOnForeground: true,
};

type AppStore = {
  profile: Profile;
  settings: Settings;
  lastTab: TabKey;
  history: Inspection[];
  reports: Report[];

  setProfile: (p: Partial<Profile>) => void;
  setSettings: (s: Partial<Settings>) => void;
  setLastTab: (t: TabKey) => void;
  addInspection: (i: Inspection) => void;
  addReports: (r: Report[]) => void;
  resetAll: () => Promise<void>;
};

export const STORAGE_KEY = 'roomcheck-app-v1';

export const useAppStore = create<AppStore>()(
  persist(
    (set) => ({
      profile: DEFAULT_PROFILE,
      settings: DEFAULT_SETTINGS,
      lastTab: 'home',
      history: HIST0,
      reports: REPORTS0,

      setProfile: (p) => set((st) => ({ profile: { ...st.profile, ...p } })),
      setSettings: (s) => set((st) => ({ settings: { ...st.settings, ...s } })),
      setLastTab: (t) => set({ lastTab: t }),
      addInspection: (i) => set((st) => ({ history: [i, ...st.history] })),
      addReports: (r) => set((st) => ({ reports: [...r, ...st.reports] })),
      resetAll: async () => {
        set({ profile: DEFAULT_PROFILE, settings: DEFAULT_SETTINGS, lastTab: 'home', history: HIST0, reports: REPORTS0 });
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
        settings: st.settings,
        lastTab: st.lastTab,
        history: st.history,
        reports: st.reports,
      }),
      // Gabungkan data tersimpan dengan default agar field baru di versi berikutnya tidak undefined.
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<AppStore>;
        return {
          ...current,
          ...p,
          profile: { ...current.profile, ...(p.profile ?? {}) },
          settings: { ...current.settings, ...(p.settings ?? {}) },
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
