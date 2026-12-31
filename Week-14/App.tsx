import './src/perf/startup'; // harus paling awal: mencatat waktu mulai JS (startup time)
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  Text,
  View,
} from 'react-native';
import { ApiErrorInfo, parseError } from './src/apiError';
import AnnouncementDetail from './src/AnnouncementScreen';
import { ANNOUNCEMENTS, Announcement } from './src/announcements';
import NotificationScreen from './src/NotificationScreen';
import { AppNotification, NotifData } from './src/notificationService';
import { useNotifications } from './src/useNotifications';
import ChecklistScreen, { Result } from './src/ChecklistScreen';
import DemoSwitcher from './src/DemoSwitcher';
import HistoryScreen from './src/HistoryScreen';
import HomeScreen from './src/HomeScreen';
import ReportsScreen from './src/ReportsScreen';
import { RoomDetail, RoomsScreen } from './src/RoomsScreen';
import SensorDashboardScreen from './src/SensorDashboardScreen';
import ProfileScreen from './src/ProfileScreen';
import SettingsScreen from './src/SettingsScreen';
import { TabKey, useAppStore, useHydrated } from './src/store';
import { useAppLifecycle } from './src/useAppLifecycle';
import { DemoSimulationMode, RequestCancelled, fetchRooms } from './src/roomService';
import PerformanceScreen from './src/PerformanceScreen';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import ErrorBoundary from './src/ErrorBoundary';
import ReleaseScreen from './src/ReleaseScreen';
import { APP_ENV, DEBUG_MODE } from './src/env';
import { useLayout } from './src/layout';
import { log as applog } from './src/logger';
import { markReady } from './src/perf/startup';
import { C, Report, Room, RoomStatus, T, setThemeMode } from './src/shared';

type Tab = TabKey;
const TABS: [Tab, string, string][] = [
  ['home', 'Beranda', '🏠'],
  ['rooms', 'Kamar', '🚪'],
  ['reports', 'Laporan', '📋'],
  ['history', 'Riwayat', '📅'],
  ['sensor', 'Sensor', '📡'],
  ['notifications', 'Notifikasi', '🔔'],
  ['perf', 'Performa', '📈'],
  ['profile', 'Profil', '👤'],
];

// Tab "Performa" adalah alat developer → hanya ada saat DEBUG_MODE (otomatis hilang di production)
const VISIBLE_TABS = TABS.filter(([k]) => k !== 'perf' || DEBUG_MODE);
const isVisibleTab = (k: unknown): k is Tab => VISIBLE_TABS.some(([t]) => t === k);

const RELOAD_AFTER_MS = 30_000; // kembali dari background > 30 detik → segarkan data server

function AppContent() {
  const insets = useSafeAreaInsets();
  const layout = useLayout();
  const [tab, setTab] = useState<Tab>('home');
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorInfo, setErrorInfo] = useState<ApiErrorInfo | null>(null);
  const [isRetrying, setIsRetrying] = useState(false);
  const [simulationMode, setSimulationMode] = useState<DemoSimulationMode>('normal');

  // ---- Global state (Sprint 10): sumber tunggal, dipersistenkan ke AsyncStorage ----
  const hydrated = useHydrated();
  const profile = useAppStore((st) => st.profile);
  const account = useAppStore((st) => st.account);
  const settings = useAppStore((st) => st.settings);
  // Tema harus aktif SEBELUM anak-anak dirender (nilai warna dibaca saat render)
  setThemeMode(settings.theme);
  const reports = useAppStore((st) => st.reports);
  const history = useAppStore((st) => st.history);
  const lastTab = useAppStore((st) => st.lastTab);
  const setLastTab = useAppStore((st) => st.setLastTab);
  const addInspection = useAppStore((st) => st.addInspection);
  const addReports = useAppStore((st) => st.addReports);
  const [showSettings, setShowSettings] = useState(false);
  const [showRelease, setShowRelease] = useState(false);
  const [resumeNote, setResumeNote] = useState<string | null>(null);
  const [detail, setDetail] = useState<Room | null>(null);
  const [checking, setChecking] = useState<Room | null>(null);

  // ---- Push Notification (Sprint 09) ----
  const [inbox, setInbox] = useState<AppNotification[]>([]);
  const [pushToken, setPushToken] = useState<string | null>(null);
  const [registered, setRegistered] = useState(false);
  const [announcement, setAnnouncement] = useState<Announcement | null>(null);
  const [pendingNav, setPendingNav] = useState<NotifData | null>(null);

  // Notifikasi masuk (foreground) → simpan ke kotak masuk
  const addToInbox = useCallback((n: AppNotification, read = false) => {
    setInbox((prev) => (prev.some((x) => x.id === n.id) ? prev : [{ ...n, read }, ...prev]));
  }, []);

  // Tap notifikasi (background / terminated / dari kotak masuk) → tandai dibaca + navigasi via payload
  useNotifications({
    onReceive: (n) => addToInbox(n),
    onTap: (n, data) => {
      addToInbox(n, true);
      setInbox((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
      setPendingNav(data);
    },
  });

  const openNotif = (n: AppNotification) => {
    setInbox((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
    setPendingNav({ ...n.data, _title: n.title, _body: n.body });
  };

  // Deep linking: baca data.screen / data.id lalu buka halaman yang sesuai
  useEffect(() => {
    if (!pendingNav) return;
    const { screen, id } = pendingNav;
    const needsRooms = screen === 'room';
    if (needsRooms && loading) return; // tunggu data kamar selesai dimuat (cold start)

    setChecking(null);
    setDetail(null);
    setAnnouncement(null);

    if (screen === 'announcement') {
      const found = ANNOUNCEMENTS.find((a) => a.id === String(id));
      setAnnouncement(
        found ?? {
          id: String(id ?? '0'),
          title: String(pendingNav._title ?? 'Pengumuman'),
          body: String(pendingNav._body ?? 'Detail pengumuman tidak ditemukan.'),
          date: new Date().toLocaleDateString('id-ID'),
        }
      );
    } else if (screen === 'room') {
      const r = rooms.find((x) => x.id === String(id) || x.no === String(id));
      if (r) setDetail(r); else setTab('rooms');
    } else if (isVisibleTab(screen)) {
      setTab(screen);
    } else if (screen) {
      applog.warn('deeplink.unknown', { screen }); // unexpected state: kembali ke state valid
      setTab('home');
    } else {
      setTab('notifications');
    }
    setPendingNav(null);
  }, [pendingNav, loading, rooms]);

  // Sprint 11 (Task 03): request kamar bisa dibatalkan → tidak ada response basi / request yatim
  const roomsCtrl = useRef<AbortController | null>(null);

  const loadRooms = useCallback(
    async (modeToUse?: DemoSimulationMode) => {
      const mode = modeToUse ?? simulationMode;
      roomsCtrl.current?.abort();                 // batalkan request sebelumnya yang masih berjalan
      const ctrl = new AbortController();
      roomsCtrl.current = ctrl;
      setLoading(true);
      setErrorInfo(null);
      setIsRetrying(true);
      try {
        const data = await fetchRooms(mode, ctrl.signal);
        if (ctrl.signal.aborted) return;
        setRooms(data);
        setErrorInfo(null);
      } catch (err: unknown) {
        if (err instanceof RequestCancelled || ctrl.signal.aborted) return; // dibatalkan sengaja, bukan error
        const info = parseError(err);
        applog.warn('rooms.load.failed', { kind: info.kind, status: info.statusCode });
        setErrorInfo(info);
        setRooms([]);
      } finally {
        if (roomsCtrl.current === ctrl) {          // hanya request terbaru yang boleh mematikan loading
          roomsCtrl.current = null;
          setLoading(false);
          setIsRetrying(false);
        }
      }
    },
    [simulationMode]
  );

  useEffect(() => {
    loadRooms('normal');
    return () => roomsCtrl.current?.abort();       // cleanup saat App di-unmount
  }, []);

  // Handler stabil (useCallback) agar layar ber-React.memo tidak render ulang tanpa alasan
  const retryRooms = useCallback(() => { loadRooms(); }, [loadRooms]);
  const scanQr = useCallback(() => Alert.alert('Scan QR', 'Akan ditambahkan di tahap berikutnya.'), []);
  const addOneReport = useCallback((r: Report) => addReports([r]), [addReports]);

  // Startup time: UI utama siap setelah hydration
  useEffect(() => { if (hydrated) markReady(); }, [hydrated]);

  const handleSelectSimulationMode = (mode: DemoSimulationMode) => {
    setSimulationMode(mode);
    loadRooms(mode);
  };

  // Rehydration: pulihkan tab terakhir sekali saja setelah data tersimpan selesai dimuat
  const restored = useRef(false);
  const [tabReady, setTabReady] = useState(false);
  useEffect(() => {
    if (hydrated && !restored.current) { restored.current = true; setTab(isVisibleTab(lastTab) ? lastTab : 'home'); setTabReady(true); }
  }, [hydrated, lastTab]);
  useEffect(() => { if (tabReady) setLastTab(tab); }, [tab, tabReady, setLastTab]);

  // ---- App Lifecycle (Sprint 10, Task 03) ----
  const { appState, log, isActive } = useAppLifecycle({
    onForeground: ({ awayMs }) => {
      if (settings.refreshOnForeground && awayMs > RELOAD_AFTER_MS) {
        loadRooms();
        setResumeNote(`Kembali setelah ${Math.round(awayMs / 1000)} detik — data kamar disegarkan.`);
      } else if (awayMs > 0) {
        setResumeNote('Selamat datang kembali — data Anda masih utuh.');
      }
    },
  });
  useEffect(() => {
    if (!resumeNote) return;
    const timer = setTimeout(() => setResumeNote(null), 4000);
    return () => clearTimeout(timer); // cleanup timer
  }, [resumeNote]);

  const save = (res: Result) => {
    if (!checking) return;
    const now = new Date();
    const date = now.toLocaleString('id-ID');
    const bad = Object.entries(res.states).filter(([, v]) => v === 'Rusak').map(([k]) => k);
    const warn = Object.entries(res.states).filter(([, v]) => v !== 'Baik').length;
    let status: RoomStatus = checking.status;
    if (bad.length) status = 'Rusak';
    else if (res.states['Kebersihan'] !== 'Baik') status = 'Perlu Dibersihkan';
    else if (res.type === 'Check-out') status = 'Kosong';
    else if (res.type === 'Check-in') status = 'Terisi';
    setRooms(rooms.map((r) => (r.id === checking.id ? { ...r, status } : r)));
    addInspection({ id: String(now.getTime()), roomNo: checking.no, type: res.type, date, by: account.loggedIn ? profile.name : 'Tamu', photos: Object.entries(res.photos).map(([item, p]) => ({ item, uri: p.uri, width: p.width, height: p.height, bytes: p.optimizedBytes, originalBytes: p.originalBytes })), note: res.note || (warn ? `${warn} item perlu perhatian` : 'Semua item baik') });
    addReports(bad.map((b, i): Report => ({ id: `${now.getTime()}${i}`, roomNo: checking.no, desc: `${b} rusak (dari inspeksi)`, priority: 'Sedang', status: 'Baru', date: now.toLocaleDateString('id-ID') })));
    setChecking(null);
    setDetail(null);
    setTab('history');
  };

  let body: React.ReactNode;

  if (checking) {
    body = <ChecklistScreen room={checking} onCancel={() => setChecking(null)} onSave={save} />;
  } else if (detail) {
    body = <RoomDetail room={rooms.find((r) => r.id === detail.id) ?? detail} history={history} onBack={() => setDetail(null)} onStart={() => setChecking(detail)} />;
  } else if (announcement) {
    body = <AnnouncementDetail item={announcement} onBack={() => setAnnouncement(null)} />;
  } else if (tab === 'notifications') {
    body = (
      <NotificationScreen
        inbox={inbox}
        token={pushToken}
        registered={registered}
        onRegistered={(tk, saved) => { if (tk) setPushToken(tk); setRegistered(saved); }}
        onOpenNotif={openNotif}
        onMarkAllRead={() => setInbox((p) => p.map((x) => ({ ...x, read: true })))}
        onClear={() => setInbox([])}
      />
    );
  } else if (tab === 'profile') {
    body = showRelease
      ? <ReleaseScreen onBack={() => setShowRelease(false)} onSimulate={(m) => { handleSelectSimulationMode(m); setShowRelease(false); setShowSettings(false); setTab('rooms'); }} />
      : showSettings
        ? <SettingsScreen onBack={() => setShowSettings(false)} onOpenRelease={() => setShowRelease(true)} appState={appState} log={log} />
        : <ProfileScreen rooms={rooms} onOpenSettings={() => setShowSettings(true)} />;
  } else if (tab === 'perf') {
    body = <PerformanceScreen />;
  } else if (tab === 'sensor') {
    body = <SensorDashboardScreen active={isActive} />;
  } else if (tab === 'home') {
    body = (
      <HomeScreen
        rooms={rooms}
        loading={loading}
        errorInfo={errorInfo}
        isRetrying={isRetrying}
        onRetry={retryRooms}
        history={history}
        go={setTab}
        onScan={scanQr}
      />
    );
  } else if (tab === 'rooms') {
    body = (
      <RoomsScreen
        rooms={rooms}
        loading={loading}
        errorInfo={errorInfo}
        isRetrying={isRetrying}
        onRetry={retryRooms}
        onOpen={setDetail}
      />
    );
  } else if (tab === 'reports') {
    body = <ReportsScreen reports={reports} rooms={rooms} onAdd={addOneReport} />;
  } else {
    body = <HistoryScreen history={history} />;
  }

  // Tunggu hydration selesai agar UI tidak berkedip dari nilai default ke nilai tersimpan
  if (!hydrated) {
    return (
      <View style={{ flex: 1, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center', gap: 12 }}>
        <ActivityIndicator color="#fff" size="large" />
        <Text style={{ color: '#fff', fontWeight: '700' }}>Memulihkan data tersimpan…</Text>
      </View>
    );
  }

  return (
    // key={theme}: semua layar dibangun ulang dengan palet baru (state global & navigasi tetap di App)
    <View key={settings.theme} style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right }}>
      <StatusBar barStyle={settings.theme === 'gelap' ? 'light-content' : 'dark-content'} />

      {!checking && DEBUG_MODE && settings.showDemoSwitcher && (
        <DemoSwitcher currentMode={simulationMode} onSelectMode={handleSelectSimulationMode} />
      )}

      {resumeNote && (
        <View accessibilityLiveRegion="polite" style={{ backgroundColor: T('#DCFCE7'), paddingVertical: 8, paddingHorizontal: 16 }}>
          <Text style={{ color: T('#166534'), fontWeight: '600', fontSize: 13 }}>↻ {resumeNote}</Text>
        </View>
      )}

      {/* Konten dibatasi lebarnya & dipusatkan pada layar lebar (tablet / landscape) */}
      <View style={{ flex: 1, width: '100%', maxWidth: layout.contentMaxW, alignSelf: 'center' }}>{body}</View>

      {!checking && (
        <View style={{ backgroundColor: T('#fff'), borderTopWidth: 1, borderColor: C.line, paddingBottom: insets.bottom }}>
         <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }}>
          {VISIBLE_TABS.map(([k, label, icon]) => (
            <Pressable
              key={k}
              onPress={() => { setTab(k); setDetail(null); setAnnouncement(null); setShowSettings(false); setShowRelease(false); }}
              accessibilityRole="tab"
              accessibilityLabel={label}
              accessibilityState={{ selected: tab === k }}
              style={{ flexGrow: 1, minWidth: 72, minHeight: 56, alignItems: 'center', justifyContent: 'center', gap: 2 }}
            >
              <View>
                <Text style={{ fontSize: 16 }}>{icon}</Text>
                {k === 'notifications' && inbox.some((n) => !n.read) && (
                  <View style={{ position: 'absolute', top: -2, right: -8, minWidth: 14, height: 14, borderRadius: 7, backgroundColor: T('#DC2626'), alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 }}>
                    <Text style={{ color: '#fff', fontSize: 9, fontWeight: '800' }}>{inbox.filter((n) => !n.read).length}</Text>
                  </View>
                )}
              </View>
              <Text style={{ fontWeight: tab === k ? '800' : '500', color: tab === k ? C.accent : C.muted, fontSize: 10 }}>{label}</Text>
            </Pressable>
          ))}
         </ScrollView>
        </View>
      )}
    </View>
  );
}

/**
 * Root: SafeAreaProvider (safe area / notch) + ErrorBoundary (unexpected state → tampilan pemulihan).
 * State global (Zustand) berada di luar pohon komponen, sehingga data tidak hilang saat boundary di-reset.
 */
export default function App() {
  useEffect(() => { applog.info('app.start', { env: APP_ENV }); }, []);
  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <AppContent />
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
