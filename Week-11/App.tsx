import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Platform,
  Pressable,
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
import { DemoSimulationMode, fetchRooms } from './src/roomService';
import {
  C,
  HIST0,
  Inspection,
  REPORTS0,
  Report,
  Room,
  RoomStatus,
} from './src/shared';

type Tab = 'home' | 'rooms' | 'reports' | 'history' | 'sensor' | 'notifications';
const TABS: [Tab, string, string][] = [
  ['home', 'Beranda', '🏠'],
  ['rooms', 'Kamar', '🚪'],
  ['reports', 'Laporan', '📋'],
  ['history', 'Riwayat', '📅'],
  ['sensor', 'Sensor', '📡'],
  ['notifications', 'Notifikasi', '🔔'],
];

export default function App() {
  const [tab, setTab] = useState<Tab>('home');
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorInfo, setErrorInfo] = useState<ApiErrorInfo | null>(null);
  const [isRetrying, setIsRetrying] = useState(false);
  const [simulationMode, setSimulationMode] = useState<DemoSimulationMode>('normal');

  const [reports, setReports] = useState<Report[]>(REPORTS0);
  const [history, setHistory] = useState<Inspection[]>(HIST0);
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
    } else if (screen) {
      setTab(screen as Tab);
    } else {
      setTab('notifications');
    }
    setPendingNav(null);
  }, [pendingNav, loading, rooms]);

  const loadRooms = useCallback(
    async (modeToUse?: DemoSimulationMode) => {
      const mode = modeToUse ?? simulationMode;
      setLoading(true);
      setErrorInfo(null);
      setIsRetrying(true);
      try {
        const data = await fetchRooms(mode);
        setRooms(data);
        setErrorInfo(null);
      } catch (err: unknown) {
        setErrorInfo(parseError(err));
        setRooms([]);
      } finally {
        setLoading(false);
        setIsRetrying(false);
      }
    },
    [simulationMode]
  );

  useEffect(() => { loadRooms('normal'); }, []);

  const handleSelectSimulationMode = (mode: DemoSimulationMode) => {
    setSimulationMode(mode);
    loadRooms(mode);
  };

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
    setHistory([{ id: String(now.getTime()), roomNo: checking.no, type: res.type, date, note: res.note || (warn ? `${warn} item perlu perhatian` : 'Semua item baik') }, ...history]);
    setReports([...bad.map((b, i): Report => ({ id: `${now.getTime()}${i}`, roomNo: checking.no, desc: `${b} rusak (dari inspeksi)`, priority: 'Sedang', status: 'Baru', date: now.toLocaleDateString('id-ID') })), ...reports]);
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
  } else if (tab === 'sensor') {
    body = <SensorDashboardScreen />;
  } else if (tab === 'home') {
    body = (
      <HomeScreen
        rooms={rooms}
        loading={loading}
        errorInfo={errorInfo}
        isRetrying={isRetrying}
        onRetry={() => loadRooms()}
        history={history}
        go={(t) => setTab(t)}
        onScan={() => Alert.alert('Scan QR', 'Akan ditambahkan di tahap berikutnya.')}
      />
    );
  } else if (tab === 'rooms') {
    body = (
      <RoomsScreen
        rooms={rooms}
        loading={loading}
        errorInfo={errorInfo}
        isRetrying={isRetrying}
        onRetry={() => loadRooms()}
        onOpen={setDetail}
      />
    );
  } else if (tab === 'reports') {
    body = <ReportsScreen reports={reports} rooms={rooms} onAdd={(r) => setReports([r, ...reports])} />;
  } else {
    body = <HistoryScreen history={history} />;
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight ?? 24 : 50 }}>
      <StatusBar barStyle="dark-content" />

      {!checking && (
        <DemoSwitcher currentMode={simulationMode} onSelectMode={handleSelectSimulationMode} />
      )}

      <View style={{ flex: 1 }}>{body}</View>

      {!checking && (
        <View style={{ flexDirection: 'row', backgroundColor: '#fff', borderTopWidth: 1, borderColor: C.line }}>
          {TABS.map(([k, label, icon]) => (
            <Pressable
              key={k}
              onPress={() => { setTab(k); setDetail(null); setAnnouncement(null); }}
              accessibilityRole="tab"
              accessibilityLabel={label}
              accessibilityState={{ selected: tab === k }}
              style={{ flex: 1, minHeight: 56, alignItems: 'center', justifyContent: 'center', gap: 2 }}
            >
              <View>
                <Text style={{ fontSize: 16 }}>{icon}</Text>
                {k === 'notifications' && inbox.some((n) => !n.read) && (
                  <View style={{ position: 'absolute', top: -2, right: -8, minWidth: 14, height: 14, borderRadius: 7, backgroundColor: '#DC2626', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 }}>
                    <Text style={{ color: '#fff', fontSize: 9, fontWeight: '800' }}>{inbox.filter((n) => !n.read).length}</Text>
                  </View>
                )}
              </View>
              <Text style={{ fontWeight: tab === k ? '800' : '500', color: tab === k ? C.primary : C.muted, fontSize: 10 }}>{label}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}
