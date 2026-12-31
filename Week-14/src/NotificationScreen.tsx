import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Linking, Platform, ScrollView, StyleSheet, Text, TextInput, View, Pressable } from 'react-native';
import {
  AppNotification,
  CHANNELS,
  NotifData,
  NotifScreen,
  PermissionState,
  getPermissionState,
  registerDevice,
  scheduleLocalTest,
  sendPushViaExpo,
} from './notificationService';
import { Badge, Btn, C, Chip, s, T, themed } from './shared';

type Props = {
  inbox: AppNotification[];
  token: string | null;
  registered: boolean;
  onRegistered: (token: string | null, saved: boolean) => void;
  onOpenNotif: (n: AppNotification) => void;
  onMarkAllRead: () => void;
  onClear: () => void;
};

const DEST: { key: NotifScreen; label: string; needsId?: boolean }[] = [
  { key: 'announcement', label: 'Pengumuman', needsId: true },
  { key: 'room', label: 'Kamar', needsId: true },
  { key: 'reports', label: 'Laporan' },
  { key: 'history', label: 'Riwayat' },
  { key: 'sensor', label: 'Sensor' },
];

const PERM_UI = themed<Record<PermissionState, { label: string; bg: string; fg: string }>>(() => ({
  granted: { label: 'Diizinkan', bg: T('#DCFCE7'), fg: T('#166534') },
  denied: { label: 'Ditolak', bg: T('#FEE2E2'), fg: T('#991B1B') },
  undetermined: { label: 'Belum ditentukan', bg: T('#FEF3C7'), fg: T('#92400E') },
}));

export default function NotificationScreen({ inbox, token, registered, onRegistered, onOpenNotif, onMarkAllRead, onClear }: Props) {
  const [perm, setPerm] = useState<PermissionState>('undetermined');
  const [busy, setBusy] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);

  // Form payload
  const [title, setTitle] = useState('Pengumuman Baru');
  const [body, setBody] = useState('Jadwal pembersihan kamar telah diperbarui.');
  const [dest, setDest] = useState<NotifScreen>('announcement');
  const [destId, setDestId] = useState('101');
  const [sending, setSending] = useState(false);
  const [sendMsg, setSendMsg] = useState<string | null>(null);

  const refreshPerm = useCallback(() => { getPermissionState().then(setPerm).catch(() => {}); }, []);
  useEffect(refreshPerm, [refreshPerm]);

  const doRegister = async () => {
    setBusy(true); setRegError(null);
    try {
      const r = await registerDevice();
      setPerm(r.permission);
      if (r.error) setRegError(r.error);
      onRegistered(r.token ?? null, r.saved);
    } finally { setBusy(false); }
  };

  const data: NotifData = { screen: dest, ...(DEST.find((d) => d.key === dest)?.needsId ? { id: destId } : {}) };
  const payloadJson = JSON.stringify({ title, body, data }, null, 2);

  const sendRemote = async () => {
    if (!token) { Alert.alert('Belum terdaftar', 'Daftarkan perangkat dulu untuk mendapatkan push token.'); return; }
    setSending(true); setSendMsg(null);
    try {
      await sendPushViaExpo(token, title, body, data);
      setSendMsg('✅ Permintaan diterima Expo Push Service. Notifikasi segera tiba di perangkat.');
    } catch (e: any) { setSendMsg(`❌ ${e?.message ?? e}`); }
    finally { setSending(false); }
  };

  const sendLocal = async () => {
    if (perm !== 'granted') { Alert.alert('Izin diperlukan', 'Berikan izin notifikasi terlebih dahulu.'); return; }
    try {
      await scheduleLocalTest(title, body, data, 5);
      setSendMsg('⏱️ Notifikasi lokal dijadwalkan 5 detik lagi. Tutup / minimize app untuk menguji kondisi background.');
    } catch (e: any) { setSendMsg(`❌ ${e?.message ?? e}`); }
  };

  const unread = inbox.filter((n) => !n.read).length;

  return (
    <ScrollView contentContainerStyle={s.page}>
      <Text style={s.h1} accessibilityRole="header">Notifikasi</Text>
      <Text style={s.p}>Push Notification: server → provider (Expo) → perangkat → RoomCheck.</Text>

      {/* ---- Task 01: Permission & Register Device ---- */}
      <Text style={s.h2} accessibilityRole="header">1. Izin & Registrasi Perangkat</Text>
      <View style={s.card}>
        <View style={s.row}>
          <Text style={s.bold}>Izin notifikasi</Text>
          <Badge {...PERM_UI[perm]} label={PERM_UI[perm].label} />
        </View>
        <View style={s.row}>
          <Text style={[s.p, { marginTop: 8 }]}>Status server</Text>
          <Badge label={registered ? 'Token tersimpan' : 'Belum terdaftar'} bg={registered ? T('#DCFCE7') : T('#FEF3C7')} fg={registered ? T('#166534') : T('#92400E')} />
        </View>
        {token && (
          <View style={styles.tokenBox}>
            <Text style={styles.tokenLabel}>Expo Push Token</Text>
            <Text selectable style={styles.tokenText}>{token}</Text>
          </View>
        )}
        {regError && <Text style={styles.err}>{regError}</Text>}
        <Btn label={busy ? 'Memproses…' : registered ? 'Daftarkan Ulang Perangkat' : 'Aktifkan Notifikasi & Daftarkan'} onPress={busy ? () => {} : doRegister} hint="Minta izin, ambil push token, lalu simpan ke server" />
        {perm === 'denied' && <Btn label="Buka Pengaturan Notifikasi" outline onPress={() => Linking.openSettings()} />}
      </View>

      {/* ---- Task 02: Kirim notifikasi ---- */}
      <Text style={s.h2} accessibilityRole="header">2. Kirim Notifikasi (Payload)</Text>
      <View style={s.card}>
        <Text style={styles.lbl}>Title</Text>
        <TextInput style={s.input} value={title} onChangeText={setTitle} accessibilityLabel="Judul notifikasi" />
        <Text style={styles.lbl}>Body</Text>
        <TextInput style={[s.input, { minHeight: 70, paddingTop: 10 }]} value={body} onChangeText={setBody} multiline accessibilityLabel="Isi notifikasi" />
        <Text style={styles.lbl}>Halaman tujuan (data.screen)</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {DEST.map((d) => <Chip key={d.key} label={d.label} active={dest === d.key} onPress={() => setDest(d.key)} />)}
        </ScrollView>
        {DEST.find((d) => d.key === dest)?.needsId && (
          <>
            <Text style={styles.lbl}>{dest === 'announcement' ? 'ID pengumuman (101–103)' : 'ID kamar (1–6)'}</Text>
            <TextInput style={s.input} value={destId} onChangeText={setDestId} keyboardType="number-pad" accessibilityLabel="ID tujuan" />
          </>
        )}
        <Text style={styles.lbl}>Preview payload JSON</Text>
        <View style={styles.code}><Text style={styles.codeText}>{payloadJson}</Text></View>

        <Btn label={sending ? 'Mengirim…' : 'Kirim via Expo Push Service'} onPress={sending ? () => {} : sendRemote} hint="Mengirim push ke token perangkat ini lewat provider" />
        <Btn label="Kirim Notifikasi Lokal (5 detik)" outline onPress={sendLocal} hint="Uji cepat tanpa server" />
        {sendMsg && <Text style={[s.p, { marginTop: 10 }]}>{sendMsg}</Text>}
        <Text style={[s.p, { fontSize: 12, marginTop: 8 }]}>
          Produksi: pengiriman dilakukan backend — jalankan <Text style={{ fontWeight: '700' }}>npm run push</Text> (lihat server/sendPush.js).
        </Text>
      </View>

      {/* ---- Inbox (in-app notification + deep link) ---- */}
      <View style={[s.row, { marginTop: 24, marginBottom: 10 }]}>
        <Text style={[s.h2, { marginTop: 0, marginBottom: 0 }]} accessibilityRole="header">
          3. Kotak Masuk {unread > 0 ? `(${unread} baru)` : ''}
        </Text>
      </View>
      {inbox.length === 0 ? (
        <View style={s.card}><Text style={s.p}>Belum ada notifikasi diterima. Kirim satu untuk mencoba.</Text></View>
      ) : (
        <>
          {inbox.map((n) => (
            <Pressable key={n.id} onPress={() => onOpenNotif(n)} accessibilityRole="button" accessibilityLabel={`Notifikasi ${n.title}. ${n.body}`}
              style={[s.card, { borderColor: n.read ? C.line : C.primary, borderWidth: n.read ? 1 : 2 }]}>
              <View style={s.row}>
                <Text style={[s.bold, { flex: 1 }]}>🔔 {n.title}</Text>
                {!n.read && <Badge label="Baru" bg={C.soft} fg={C.dark} />}
              </View>
              <Text style={[s.p, { marginTop: 2 }]}>{n.body}</Text>
              <Text style={{ color: C.muted, fontSize: 12, marginTop: 4 }}>
                {n.receivedAt}{n.data.screen ? `  ·  → ${n.data.screen}${n.data.id ? ` #${n.data.id}` : ''}` : ''}
              </Text>
            </Pressable>
          ))}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}><Btn label="Tandai dibaca" outline onPress={onMarkAllRead} /></View>
            <View style={{ flex: 1 }}><Btn label="Hapus semua" outline onPress={onClear} /></View>
          </View>
        </>
      )}

      {/* ---- Penjelasan konsep dari materi ---- */}
      <Text style={s.h2} accessibilityRole="header">Kondisi Aplikasi Saat Menerima</Text>
      {[
        ['🟢 Foreground', 'App terbuka: notifikasi diterima app dan tampil sebagai banner + masuk kotak masuk.'],
        ['🟡 Background', 'App di belakang: notifikasi ditampilkan sistem. Tap akan membuka app & halaman tujuan.'],
        ['🔴 Terminated', 'App tertutup: sistem tetap menampilkan notifikasi; tap membuka app lalu navigasi (cold start).'],
      ].map(([t, d]) => (
        <View key={t} style={s.card}><Text style={s.bold}>{t}</Text><Text style={s.p}>{d}</Text></View>
      ))}

      <Text style={s.h2} accessibilityRole="header">Android Notification Channel</Text>
      {CHANNELS.map((c) => (
        <View key={c.id} style={s.card}>
          <Text style={s.bold}>{c.name}</Text>
          <Text style={s.p}>{c.desc}{Platform.OS === 'android' ? '' : ' (khusus Android)'}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = themed(() => StyleSheet.create({
  lbl: { fontSize: 13, fontWeight: '700', color: C.muted, marginTop: 12, marginBottom: 6 },
  tokenBox: { backgroundColor: T('#F8FAFC'), borderWidth: 1, borderColor: C.line, borderRadius: 12, padding: 10, marginTop: 10 },
  tokenLabel: { fontSize: 12, fontWeight: '700', color: C.muted },
  tokenText: { fontSize: 13, color: C.text, marginTop: 2 },
  err: { color: T('#B91C1C'), fontSize: 13, marginTop: 10, lineHeight: 19 },
  code: { backgroundColor: T('#0F172A'), borderRadius: 12, padding: 12 },
  codeText: { color: T('#E2E8F0'), fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', fontSize: 12 },
}));
