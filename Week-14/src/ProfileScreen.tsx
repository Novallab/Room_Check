import React, { useState } from 'react';
import { Alert, ScrollView, Text, TextInput, View } from 'react-native';
import { Badge, Btn, C, Chip, Room, s, T } from './shared';
import { initials, useAppStore } from './store';

const ROLES = ['Petugas Inspeksi', 'Pengelola Kos', 'Admin'];

// Halaman Profil — membaca & mengubah GLOBAL state yang sama dengan Home dan Pengaturan.
export default function ProfileScreen({ rooms, onOpenSettings }: { rooms: Room[]; onOpenSettings: () => void }) {
  const profile = useAppStore((st) => st.profile);
  const setProfile = useAppStore((st) => st.setProfile);
  const account = useAppStore((st) => st.account);
  const signIn = useAppStore((st) => st.signIn);
  const signOut = useAppStore((st) => st.signOut);
  const history = useAppStore((st) => st.history);
  const reports = useAppStore((st) => st.reports);

  // LOCAL state: draft form, hanya hidup di halaman ini sampai ditekan "Simpan".
  const [name, setName] = useState(profile.name);
  const [role, setRole] = useState(profile.role);
  const dirty = name.trim() !== profile.name || role !== profile.role;

  const save = () => {
    if (!name.trim()) return Alert.alert('Belum lengkap', 'Nama tidak boleh kosong.');
    setProfile({ name: name.trim(), role });
    Alert.alert('Tersimpan', 'Profil diperbarui. Halaman Beranda dan Pengaturan ikut menampilkan data terbaru.');
  };

  const mine = history.filter((h) => h.by === profile.name).length;

  const confirmSignOut = () =>
    Alert.alert('Keluar dari akun?', 'Beranda, Profil, dan Pengaturan akan menampilkan status tamu.', [
      { text: 'Batal', style: 'cancel' },
      { text: 'Keluar', style: 'destructive', onPress: signOut },
    ]);

  return (
    <ScrollView contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
      <Text style={s.h1} accessibilityRole="header">Profil</Text>

      <View style={[s.card, { marginTop: 12, alignItems: 'center', paddingVertical: 20 }]}>
        <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: '#fff', fontSize: 26, fontWeight: '800' }}>{initials(profile.name)}</Text>
        </View>
        <Text style={[s.bold, { marginTop: 10, fontSize: 18 }]}>{profile.name}</Text>
        <Text style={s.p}>{profile.role}</Text>
        <View style={{ marginTop: 8 }}>
          <Badge label={account.loggedIn ? 'AKUN AKTIF' : 'TAMU'} bg={account.loggedIn ? T('#DCFCE7') : T('#FEF3C7')} fg={account.loggedIn ? T('#166534') : T('#92400E')} />
        </View>
        {account.loggedIn ? (
          <Btn label="Keluar" outline onPress={confirmSignOut} hint="Mengubah status akun menjadi tamu" />
        ) : (
          <Btn label="Masuk" onPress={signIn} hint="Mengaktifkan akun di perangkat ini" />
        )}
        <Text style={{ color: C.muted, fontSize: 12, marginTop: 8, textAlign: 'center' }}>
          Sesi lokal di perangkat — hanya penanda status, tidak ada token yang disimpan.
        </Text>
      </View>

      <Text style={s.h2} accessibilityRole="header">Ubah profil</Text>
      <View style={s.card}>
        <Text style={{ fontSize: 13, fontWeight: '700', color: C.muted, marginBottom: 6 }}>Nama</Text>
        <TextInput style={s.input} value={name} onChangeText={setName} accessibilityLabel="Nama pengguna" placeholder="Nama petugas" />
        <Text style={{ fontSize: 13, fontWeight: '700', color: C.muted, marginTop: 12, marginBottom: 6 }}>Peran</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {ROLES.map((r) => <Chip key={r} label={r} active={role === r} onPress={() => setRole(r)} />)}
        </ScrollView>
        {dirty && <Text style={{ color: T('#92400E'), fontSize: 13, marginTop: 10 }}>● Draft belum disimpan (state lokal, akan hilang jika pindah halaman).</Text>}
        <Btn label="Simpan Profil" onPress={save} hint="Menyimpan ke state global dan penyimpanan perangkat" />
      </View>

      <Text style={s.h2} accessibilityRole="header">Ringkasan aktivitas</Text>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {[[String(mine), 'Inspeksi oleh saya'], [String(history.length), 'Total riwayat'], [String(reports.length), 'Laporan']].map(([v, l]) => (
          <View key={l} style={[s.card, { flex: 1, alignItems: 'center' }]}>
            <Text style={{ fontSize: 24, fontWeight: '800', color: C.accent }}>{v}</Text>
            <Text style={{ fontSize: 12, color: C.muted, textAlign: 'center' }}>{l}</Text>
          </View>
        ))}
      </View>

      <Text style={s.h2} accessibilityRole="header">Jenis state di aplikasi ini</Text>
      <View style={s.card}>
        <View style={s.row}><Text style={s.bold}>Local</Text><Badge label="Draft form profil" bg={T('#DBEAFE')} fg={T('#1E3A8A')} /></View>
        <Text style={s.p}>Hanya dipakai satu komponen (useState).</Text>
      </View>
      <View style={s.card}>
        <View style={s.row}><Text style={s.bold}>Global</Text><Badge label="Profil, pengaturan" bg={T('#EDE9FE')} fg={T('#5B21B6')} /></View>
        <Text style={s.p}>Dibaca Beranda, Profil, Pengaturan, Riwayat (Zustand + persist).</Text>
      </View>
      <View style={s.card}>
        <View style={s.row}><Text style={s.bold}>Server</Text><Badge label={`${rooms.length} kamar`} bg={T('#FEF3C7')} fg={T('#92400E')} /></View>
        <Text style={s.p}>Daftar kamar dari API; punya state loading, success, error.</Text>
      </View>

      <Btn label="Buka Pengaturan" outline onPress={onOpenSettings} />
    </ScrollView>
  );
}
