import React, { useCallback, useEffect, useState } from 'react';
import { Alert, ScrollView, Switch, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { APP_ENV, DEBUG_MODE, IS_PRODUCTION } from './env';
import { Badge, Btn, C, Chip, s, T, themed } from './shared';
import { InspectionType, STORAGE_KEY, initials, useAppStore, useHydrated } from './store';
import { LifecycleEvent, getActiveListenerCount } from './useAppLifecycle';
import type { AppStateStatus } from 'react-native';

const TYPES: InspectionType[] = ['Rutin', 'Check-in', 'Check-out'];
const STATE_UI = themed<Record<string, { bg: string; fg: string; label: string }>>(() => ({
  active: { bg: T('#DCFCE7'), fg: T('#166534'), label: 'ACTIVE · foreground' },
  inactive: { bg: T('#FEF3C7'), fg: T('#92400E'), label: 'INACTIVE · interupsi' },
  background: { bg: T('#DBEAFE'), fg: T('#1E3A8A'), label: 'BACKGROUND' },
}));

type Props = {
  onBack: () => void;
  onOpenRelease: () => void;
  appState: AppStateStatus;
  log: LifecycleEvent[];
};

export default function SettingsScreen({ onBack, onOpenRelease, appState, log }: Props) {
  const profile = useAppStore((st) => st.profile);
  const account = useAppStore((st) => st.account);
  const settings = useAppStore((st) => st.settings);
  const setSettings = useAppStore((st) => st.setSettings);
  const resetAll = useAppStore((st) => st.resetAll);
  const hydrated = useHydrated();

  const [stored, setStored] = useState<{ keys: string[]; bytes: number } | null>(null);
  const refreshStored = useCallback(async () => {
    try {
      const keys = [...(await AsyncStorage.getAllKeys())];
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      setStored({ keys, bytes: raw ? raw.length : 0 });
    } catch { setStored({ keys: [], bytes: 0 }); }
  }, []);
  useEffect(() => { refreshStored(); }, [refreshStored, settings, profile]);

  const rehydrate = async () => {
    await useAppStore.persist.rehydrate(); // rehydration: pulihkan state dari nilai tersimpan
    await refreshStored();
    Alert.alert('Rehydrate', 'State dipulihkan dari penyimpanan perangkat.');
  };

  const clear = () =>
    Alert.alert('Hapus data tersimpan?', 'Profil, pengaturan, riwayat, dan laporan kembali ke nilai awal.', [
      { text: 'Batal', style: 'cancel' },
      { text: 'Hapus', style: 'destructive', onPress: async () => { await resetAll(); await refreshStored(); } },
    ]);

  const st = STATE_UI[appState] ?? STATE_UI.active;

  return (
    <ScrollView contentContainerStyle={s.page}>
      <Btn label="Kembali ke Profil" outline onPress={onBack} />
      <Text style={[s.h1, { marginTop: 16 }]} accessibilityRole="header">Pengaturan</Text>

      {/* Bukti global state: data yang sama dengan Beranda & Profil */}
      <View style={[s.card, { marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 12 }]}>
        <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: '#fff', fontWeight: '800' }}>{initials(profile.name)}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.bold}>{profile.name}</Text>
          <Text style={s.p}>{profile.role}</Text>
        </View>
        <Badge label={account.loggedIn ? 'AKUN AKTIF' : 'TAMU'} bg={account.loggedIn ? T('#DCFCE7') : T('#FEF3C7')} fg={account.loggedIn ? T('#166534') : T('#92400E')} />
      </View>

      <Text style={s.h2} accessibilityRole="header">Preferensi (tersimpan)</Text>
      <View style={s.card}>
        <Text style={s.bold}>Tema tampilan</Text>
        <Text style={s.p}>Tersimpan dan dipulihkan saat aplikasi dibuka kembali.</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }}>
          <Chip label="Terang" active={settings.theme === 'terang'} onPress={() => setSettings({ theme: 'terang' })} />
          <Chip label="Gelap" active={settings.theme === 'gelap'} onPress={() => setSettings({ theme: 'gelap' })} />
        </ScrollView>
      </View>
      <View style={s.card}>
        <Text style={s.bold}>Jenis inspeksi default</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }}>
          {TYPES.map((t) => <Chip key={t} label={t} active={settings.defaultInspectionType === t} onPress={() => setSettings({ defaultInspectionType: t })} />)}
        </ScrollView>
      </View>
      <View style={[s.card, s.row]}>
        <View style={{ flex: 1 }}>
          <Text style={s.bold}>Segarkan data saat kembali</Text>
          <Text style={s.p}>Muat ulang daftar kamar bila aplikasi kembali dari background lebih dari 30 detik.</Text>
        </View>
        <Switch value={settings.refreshOnForeground} onValueChange={(v) => setSettings({ refreshOnForeground: v })} accessibilityLabel="Segarkan data saat kembali ke aplikasi" />
      </View>
      {DEBUG_MODE && (
      <View style={[s.card, s.row]}>
        <View style={{ flex: 1 }}>
          <Text style={s.bold}>Panel simulasi API</Text>
          <Text style={s.p}>Tampilkan pengalih simulasi error (demo Sprint 05) di bagian atas.</Text>
        </View>
        <Switch value={settings.showDemoSwitcher} onValueChange={(v) => setSettings({ showDemoSwitcher: v })} accessibilityLabel="Tampilkan panel simulasi API" />
      </View>
      )}

      <Text style={s.h2} accessibilityRole="header">Tentang & rilis</Text>
      <View style={s.card}>
        <View style={s.row}>
          <Text style={s.bold}>RoomCheck {Constants.expoConfig?.version ?? ''}</Text>
          <Badge label={APP_ENV.toUpperCase()} bg={T(IS_PRODUCTION ? '#DCFCE7' : '#FEF3C7')} fg={T(IS_PRODUCTION ? '#166534' : '#92400E')} />
        </View>
        <Text style={s.p}>Periksa kesiapan rilis: konfigurasi, keamanan, hasil QA, dan bukti pengujian.</Text>
        <Btn label="Buka Kesiapan Rilis" onPress={onOpenRelease} />
      </View>

      <Text style={s.h2} accessibilityRole="header">Penyimpanan & hydration</Text>
      <View style={s.card}>
        <View style={s.row}>
          <Text style={s.bold}>Status hydration</Text>
          <Badge label={hydrated ? 'Sudah dimuat' : 'Memuat…'} bg={hydrated ? T('#DCFCE7') : T('#FEF3C7')} fg={hydrated ? T('#166534') : T('#92400E')} />
        </View>
        <Text style={[s.p, { marginTop: 8 }]}>Kunci AsyncStorage: {stored?.keys.join(', ') || '—'}</Text>
        <Text style={s.p}>Ukuran data tersimpan: {stored ? `${(stored.bytes / 1024).toFixed(1)} KB` : '—'}</Text>
        <Text style={{ color: C.muted, fontSize: 12, marginTop: 6 }}>Token login tidak disimpan di sini — tetap di SecureStore.</Text>
        <Btn label="Rehydrate dari penyimpanan" outline onPress={rehydrate} />
        <Btn label="Hapus data tersimpan" outline onPress={clear} />
      </View>

      <Text style={s.h2} accessibilityRole="header">Monitor App Lifecycle</Text>
      <View style={s.card}>
        <View style={s.row}>
          <Text style={s.bold}>Status saat ini</Text>
          <Badge label={st.label} bg={st.bg} fg={st.fg} />
        </View>
        <Text style={[s.p, { marginTop: 8 }]}>Listener AppState aktif: <Text style={{ fontWeight: '800', color: C.text }}>{getActiveListenerCount()}</Text> (harus selalu 1 — cleanup berjalan)</Text>
        <Text style={{ color: C.muted, fontSize: 12, marginTop: 6 }}>Coba tekan tombol Home, buka aplikasi lain, lalu kembali ke RoomCheck.</Text>
      </View>
      {log.length === 0 ? (
        <View style={s.card}><Text style={s.p}>Belum ada perubahan status.</Text></View>
      ) : (
        log.map((e) => (
          <View key={e.id} style={[s.card, { paddingVertical: 10 }]}>
            <Text style={{ color: C.text, fontWeight: '600' }}>{e.from} → {e.to}</Text>
            <Text style={{ color: C.muted, fontSize: 12 }}>{e.at}</Text>
          </View>
        ))
      )}
    </ScrollView>
  );
}
