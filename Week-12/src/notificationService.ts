import { Platform } from 'react-native';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { API_URL } from './config';

// ---------- Tipe payload (slide 7: title, body, data payload) ----------
export type NotifScreen =
  | 'announcement'
  | 'room'
  | 'reports'
  | 'history'
  | 'sensor'
  | 'home'
  | 'rooms'
  | 'notifications';

export type NotifData = { screen?: NotifScreen; id?: string; [k: string]: unknown };

export type AppNotification = {
  id: string;
  title: string;
  body: string;
  data: NotifData;
  receivedAt: string;
  read: boolean;
};

export type PermissionState = 'granted' | 'denied' | 'undetermined';

// ---------- Notification handler (slide 9: kondisi FOREGROUND) ----------
// Saat app terbuka, notifikasi tetap ditampilkan sebagai banner + masuk ke daftar notifikasi.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

// ---------- Android Notification Channel (slide 8) ----------
export const CHANNELS = [
  { id: 'pengumuman', name: 'Pengumuman', desc: 'Informasi penting dari pengelola kos', importance: Notifications.AndroidImportance.HIGH },
  { id: 'tugas', name: 'Tugas', desc: 'Tugas inspeksi & perbaikan kamar', importance: Notifications.AndroidImportance.DEFAULT },
  { id: 'reminder', name: 'Reminder', desc: 'Pengingat jadwal pengecekan', importance: Notifications.AndroidImportance.LOW },
] as const;

export async function setupAndroidChannels() {
  if (Platform.OS !== 'android') return;
  for (const c of CHANNELS) {
    await Notifications.setNotificationChannelAsync(c.id, {
      name: c.name,
      description: c.desc,
      importance: c.importance,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#1E40AF',
    });
  }
}

// ---------- Notification Permission (slide 8: runtime permission) ----------
const toState = (s: Notifications.NotificationPermissionsStatus): PermissionState =>
  s.granted ? 'granted' : s.canAskAgain === false || s.status === 'denied' ? 'denied' : 'undetermined';

export async function getPermissionState(): Promise<PermissionState> {
  return toState(await Notifications.getPermissionsAsync());
}

export async function requestPermission(): Promise<PermissionState> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return 'granted';
  return toState(await Notifications.requestPermissionsAsync());
}

// ---------- Register device & Push Token (slide 6, 11, Task 01) ----------
export class RegisterError extends Error {}

export async function getExpoPushToken(): Promise<string> {
  if (!Device.isDevice) {
    throw new RegisterError('Push token hanya bisa didapat di perangkat fisik (bukan emulator).');
  }
  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId || String(projectId).startsWith('GANTI')) {
    throw new RegisterError('projectId EAS belum diisi. Jalankan `npx eas init` lalu isi extra.eas.projectId di app.json.');
  }
  try {
    const token = await Notifications.getExpoPushTokenAsync({ projectId });
    return token.data; // ExponentPushToken[xxxxxxxx]
  } catch (e: any) {
    throw new RegisterError(
      `Gagal mengambil push token: ${e?.message ?? e}. (Di Expo Go Android SDK 53+ push remote tidak didukung — gunakan development build.)`
    );
  }
}

// Kirim & simpan token ke backend (json-server: koleksi /devices). Upsert berdasarkan token.
export async function saveTokenToServer(token: string): Promise<void> {
  const base = API_URL.replace(/\/+$/, '');
  const payload = {
    token,
    platform: Platform.OS,
    deviceName: Device.deviceName ?? Device.modelName ?? 'unknown',
    updated_at: new Date().toISOString(),
  };
  const found = await fetch(`${base}/devices?token=${encodeURIComponent(token)}`);
  if (!found.ok) throw new RegisterError(`Server menolak (status ${found.status}).`);
  const list: { id: string | number }[] = await found.json();
  const res = list.length
    ? await fetch(`${base}/devices/${list[0].id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
    : await fetch(`${base}/devices`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
  if (!res.ok) throw new RegisterError(`Gagal menyimpan token (status ${res.status}).`);
}

/** Alur lengkap Task 01: request permission → register device → get token → kirim ke server. */
export async function registerDevice(): Promise<{ permission: PermissionState; token?: string; saved: boolean; error?: string }> {
  await setupAndroidChannels();
  const permission = await requestPermission();
  if (permission !== 'granted') return { permission, saved: false, error: 'Izin notifikasi belum diberikan.' };
  let token: string | undefined;
  try {
    token = await getExpoPushToken();
    await saveTokenToServer(token);
    return { permission, token, saved: true };
  } catch (e: any) {
    return { permission, token, saved: false, error: e?.message ?? String(e) };
  }
}

// ---------- Kirim notifikasi (Task 02) ----------
const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

/**
 * Mengirim lewat Expo Push Service (provider). Pada produksi pemanggilan ini dilakukan oleh BACKEND
 * (lihat server/sendPush.js); di aplikasi hanya untuk demo/pengujian ke token milik sendiri.
 */
export async function sendPushViaExpo(token: string, title: string, body: string, data: NotifData, channelId = 'pengumuman') {
  const res = await fetch(EXPO_PUSH_URL, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ to: token, title, body, data, sound: 'default', channelId, priority: 'high' }),
  });
  const json = await res.json();
  const ticket = json?.data;
  if (!res.ok || ticket?.status === 'error') {
    throw new Error(ticket?.message ?? json?.errors?.[0]?.message ?? `Gagal kirim (status ${res.status})`);
  }
  return ticket;
}

/** Notifikasi lokal untuk uji cepat (bisa di Expo Go / tanpa token). Muncul setelah `seconds` detik. */
export async function scheduleLocalTest(title: string, body: string, data: NotifData, seconds = 5) {
  await setupAndroidChannels();
  return Notifications.scheduleNotificationAsync({
    content: { title, body, data, sound: 'default' },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds, channelId: 'pengumuman' },
  });
}

// ---------- Helper konversi ----------
export function toAppNotification(n: Notifications.Notification): AppNotification {
  const c = n.request.content;
  return {
    id: n.request.identifier,
    title: c.title ?? 'Notifikasi',
    body: c.body ?? '',
    data: (c.data ?? {}) as NotifData,
    receivedAt: new Date(n.date * (n.date < 1e12 ? 1000 : 1)).toLocaleString('id-ID'),
    read: false,
  };
}
