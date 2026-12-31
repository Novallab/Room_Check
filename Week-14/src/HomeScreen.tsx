import React, { memo, useMemo } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { ApiErrorInfo } from './apiError';
import { Badge, Btn, C, Inspection, Room, RoomStatus, RS, s, T, themed } from './shared';
import { useLayout } from './layout';
import { initials, useAppStore } from './store';

type Props = {
  rooms: Room[];
  loading: boolean;
  errorInfo: ApiErrorInfo | null;
  isRetrying?: boolean;
  onRetry: () => void;
  history: Inspection[];
  onScan: () => void;
  go: (t: 'rooms' | 'reports' | 'history' | 'profile') => void;
};

function HomeScreen({
  rooms,
  loading,
  errorInfo,
  onRetry,
  history,
  onScan,
  go,
}: Props) {
  const profile = useAppStore((st) => st.profile); // GLOBAL state: sama dengan Profil & Pengaturan
  const account = useAppStore((st) => st.account);
  const { isTablet } = useLayout();
  const signIn = useAppStore((st) => st.signIn);
  const statuses: RoomStatus[] = ['Terisi', 'Kosong', 'Perlu Dibersihkan', 'Rusak'];
  // useMemo: hitung jumlah per status sekali per perubahan `rooms` (sebelumnya filter diulang 8× per render)
  const counts = useMemo(() => {
    const c: Record<RoomStatus, number> = { Terisi: 0, Kosong: 0, 'Perlu Dibersihkan': 0, Rusak: 0 };
    rooms.forEach((r) => { c[r.status] += 1; });
    return c;
  }, [rooms]);

  return (
    <ScrollView
      contentContainerStyle={s.page}
      refreshControl={
        <RefreshControl
          refreshing={loading}
          onRefresh={onRetry}
          colors={[C.primary]}
          tintColor={C.primary}
        />
      }
    >
      {/* Banner Error / Offline jika ada gangguan API */}
      {errorInfo && (
        <View style={styles.errorBanner}>
          <View style={{ flex: 1 }}>
            <Text style={styles.errorBannerTitle}>
              {errorInfo.kind === 'offline' ? '📡 ' : '⚠️ '}
              {errorInfo.title}
            </Text>
            <Text style={styles.errorBannerMsg}>{errorInfo.message}</Text>
          </View>
          <Pressable
            onPress={onRetry}
            style={({ pressed }) => [
              styles.errorBannerBtn,
              pressed && { opacity: 0.8 },
            ]}
          >
            <Text style={styles.errorBannerBtnText}>Coba Lagi</Text>
          </Pressable>
        </View>
      )}

      {/* Loading banner jika sedang mengambil data awal */}
      {loading && !errorInfo && rooms.length === 0 && (
        <View style={styles.loadingBanner}>
          <ActivityIndicator size="small" color={C.primary} />
          <Text style={styles.loadingBannerText}>
            Memuat data kamar dari server...
          </Text>
        </View>
      )}

      {/* Sapaan dari global state (berubah otomatis saat profil diubah) */}
      <Pressable
        onPress={() => go('profile')}
        accessibilityRole="button"
        accessibilityLabel={`Profil ${profile.name}, ${profile.role}. Buka profil`}
        style={[s.card, { flexDirection: 'row', alignItems: 'center', gap: 12 }]}
      >
        <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: '#fff', fontWeight: '800' }}>{initials(profile.name)}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <View style={[s.row, { justifyContent: 'flex-start' }]}>
            <Text style={s.bold}>Halo, {profile.name.split(' ')[0]}!</Text>
            <Badge label={account.loggedIn ? 'AKUN AKTIF' : 'TAMU'} bg={account.loggedIn ? T('#DCFCE7') : T('#FEF3C7')} fg={account.loggedIn ? T('#166534') : T('#92400E')} />
          </View>
          <Text style={s.p}>
            {account.loggedIn ? `${profile.role} · kelola inspeksi kamar Anda.` : 'Masuk agar inspeksi tercatat atas nama Anda.'}
          </Text>
        </View>
        <Text style={{ color: C.accent, fontWeight: '700' }}>Profil ›</Text>
      </Pressable>
      {!account.loggedIn && <Btn label="Masuk" outline onPress={signIn} hint="Mengaktifkan akun di perangkat ini" />}

      <View
        style={{
          backgroundColor: C.primary,
          borderRadius: 20,
          padding: 20,
        }}
      >
        <Text style={[s.h1, { color: '#fff' }]} accessibilityRole="header">
          Room Check
        </Text>
        <Text style={{ color: T('#E0ECFF'), fontSize: 16, marginTop: 4 }}>
          Cek kamar cepat, lengkap dengan bukti foto.
        </Text>
      </View>

      <Text style={s.h2} accessibilityRole="header">
        Kondisi kamar ({rooms.length})
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {statuses.map((st) => (
          <View
            key={st}
            accessible
            accessibilityLabel={`${st}: ${counts[st]} kamar`}
            style={{
              flexGrow: 1,
              flexBasis: isTablet ? '22%' : '45%',
              backgroundColor: RS[st].bg,
              borderRadius: 16,
              padding: 14,
            }}
          >
            <Text style={{ fontSize: 30, fontWeight: '800', color: RS[st].fg }}>
              {counts[st]}
            </Text>
            <Text style={{ fontSize: 14, fontWeight: '600', color: RS[st].fg }}>
              {st}
            </Text>
          </View>
        ))}
      </View>

      <Btn
        label="Mulai Inspeksi"
        onPress={() => go('rooms')}
        hint="Pilih kamar yang akan dicek"
      />
      <Btn
        label="Scan QR Kamar"
        outline
        onPress={onScan}
        hint="Buka checklist lewat QR kamar"
      />
      <Btn label="Lapor Kerusakan" outline onPress={() => go('reports')} />

      <Text style={s.h2} accessibilityRole="header">
        Inspeksi terbaru
      </Text>
      {history.slice(0, 3).map((h) => (
        <View key={h.id} style={s.card}>
          <View style={s.row}>
            <Text style={s.bold}>
              Kamar {h.roomNo} · {h.type}
            </Text>
          </View>
          <Text style={s.p}>{h.date}{h.by ? ` · ${h.by}` : ''}</Text>
          <Text style={s.p}>{h.note}</Text>
        </View>
      ))}

      <View style={[s.card, { backgroundColor: C.soft, marginTop: 14 }]}>
        <Text style={s.bold}>Cara pakai</Text>
        <Text style={s.p}>
          1. Pilih kamar atau scan QR-nya.{'\n'}2. Isi checklist dan tambahkan
          foto.{'\n'}3. Simpan, status kamar dan riwayat terbarui otomatis.
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = themed(() => StyleSheet.create({
  errorBanner: {
    backgroundColor: T('#FEE2E2'),
    borderWidth: 1,
    borderColor: T('#FCA5A5'),
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  errorBannerTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: T('#991B1B'),
  },
  errorBannerMsg: {
    fontSize: 12,
    color: T('#B91C1C'),
    marginTop: 2,
  },
  errorBannerBtn: {
    backgroundColor: T('#DC2626'),
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  errorBannerBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  loadingBanner: {
    backgroundColor: T('#EFF6FF'),
    borderWidth: 1,
    borderColor: T('#BFDBFE'),
    borderRadius: 12,
    padding: 10,
    marginBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  loadingBannerText: {
    fontSize: 13,
    color: T('#1E40AF'),
    fontWeight: '600',
  },
}));

// React.memo: layar tidak render ulang bila props tidak berubah (handler dari App sudah stabil)
export default memo(HomeScreen);
