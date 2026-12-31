import React, { memo, useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ApiErrorInfo } from './apiError';
import ApiStateView from './ApiStateView';
import { useLayout } from './layout';
import { Badge, Btn, C, Chip, Inspection, Room, RS, s, themed } from './shared';

type RoomsScreenProps = {
  rooms: Room[];
  loading: boolean;
  errorInfo: ApiErrorInfo | null;
  isRetrying?: boolean;
  onRetry: () => void;
  onOpen: (r: Room) => void;
};

// Sprint 11: baris kamar dipisah jadi komponen ber-React.memo → hanya baris yang datanya berubah yang dirender
const RoomItem = memo(function RoomItem({ room, onOpen, columns }: { room: Room; onOpen: (r: Room) => void; columns: number }) {
  return (
    <Pressable
      onPress={() => onOpen(room)}
      accessibilityRole="button"
      accessibilityLabel={`Kamar ${room.no}, ${room.type}, status ${room.status}`}
      style={[s.card, s.row, { minHeight: 64 }, columns > 1 && { flex: 1, maxWidth: '49%' }]}
    >
      <View>
        <Text style={s.bold}>Kamar {room.no}</Text>
        <Text style={s.p}>
          {room.type}
          {room.tenant ? ` · ${room.tenant}` : ''}
        </Text>
      </View>
      <Badge label={room.status} {...RS[room.status]} />
    </Pressable>
  );
});

const FILTERS = ['Semua', 'Terisi', 'Kosong', 'Perlu Dibersihkan', 'Rusak'];
const roomKey = (r: Room) => r.id;

function RoomsScreenBase({
  rooms,
  loading,
  errorInfo,
  isRetrying = false,
  onRetry,
  onOpen,
}: RoomsScreenProps) {
  const { columns } = useLayout(); // Sprint 12: responsif — 2 kolom pada layar lebar / landscape
  const [q, setQ] = useState('');
  const [f, setF] = useState('Semua');

  // useMemo: filter hanya dihitung ulang saat data / pencarian / filter berubah
  const list = useMemo(() => {
    const needle = q.toLowerCase();
    return rooms.filter((r) => (f === 'Semua' || r.status === f) && r.no.toLowerCase().includes(needle));
  }, [rooms, f, q]);

  // useCallback: referensi stabil agar RoomItem (memo) tidak render ulang
  const renderItem = useCallback(({ item }: { item: Room }) => <RoomItem room={item} onOpen={onOpen} columns={columns} />, [onOpen, columns]);

  // 1. Loading State (Slide 5, 10)
  if (loading && rooms.length === 0) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={s.h1} accessibilityRole="header">
            Daftar Kamar
          </Text>
        </View>
        <ApiStateView type="loading" isRetrying={isRetrying} />
      </View>
    );
  }

  // 2. Error State: 4xx, 5xx, Timeout, Offline (Slide 5, 9, 10, 11)
  if (errorInfo) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={s.h1} accessibilityRole="header">
            Daftar Kamar
          </Text>
        </View>
        <ApiStateView type="error" errorInfo={errorInfo} onRetry={onRetry} isRetrying={isRetrying} />
      </View>
    );
  }

  // 3. Empty State (Slide 5, 14)
  if (!loading && rooms.length === 0) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={s.h1} accessibilityRole="header">
            Daftar Kamar
          </Text>
        </View>
        <ApiStateView type="empty" onRetry={onRetry} />
      </View>
    );
  }

  // 4. Success State — FlatList (windowing) menggantikan ScrollView + map
  const header = (
    <View>
      <Text style={s.h1} accessibilityRole="header">
        Daftar Kamar
      </Text>
      <TextInput
        style={[s.input, { marginTop: 12 }]}
        placeholder="Cari nomor kamar"
        value={q}
        onChangeText={setQ}
        accessibilityLabel="Cari nomor kamar"
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 12 }}>
        {FILTERS.map((x) => (
          <Chip key={x} label={x} active={f === x} onPress={() => setF(x)} />
        ))}
      </ScrollView>
    </View>
  );

  return (
    <FlatList
      key={`kolom-${columns}`}
      numColumns={columns}
      columnWrapperStyle={columns > 1 ? { gap: 10 } : undefined}
      data={list}
      keyExtractor={roomKey}
      renderItem={renderItem}
      ListHeaderComponent={header}
      ListEmptyComponent={
        <View style={{ paddingVertical: 24, alignItems: 'center' }}>
          <Text style={s.p}>Tidak ada kamar yang cocok dengan pencarian.</Text>
        </View>
      }
      contentContainerStyle={s.page}
      keyboardShouldPersistTaps="handled"
      initialNumToRender={12}
      windowSize={7}
      refreshControl={
        <RefreshControl refreshing={loading} onRefresh={onRetry} colors={[C.primary]} tintColor={C.primary} />
      }
    />
  );
}

export const RoomsScreen = memo(RoomsScreenBase);

export function RoomDetail({
  room,
  history,
  onBack,
  onStart,
}: {
  room: Room;
  history: Inspection[];
  onBack: () => void;
  onStart: () => void;
}) {
  const hs = history.filter((h) => h.roomNo === room.no);
  return (
    <ScrollView contentContainerStyle={s.page}>
      <Btn label="Kembali" outline onPress={onBack} />
      <Text style={[s.h1, { marginTop: 16 }]} accessibilityRole="header">
        Kamar {room.no}
      </Text>
      <View style={[s.card, { marginTop: 12 }]}>
        <Text style={s.p}>Tipe: {room.type}</Text>
        <Text style={s.p}>Penghuni: {room.tenant ?? '-'}</Text>
        <View style={{ marginTop: 8, alignSelf: 'flex-start' }}>
          <Badge label={room.status} {...RS[room.status]} />
        </View>
      </View>
      <Btn label="Mulai Inspeksi" onPress={onStart} />
      <Text style={s.h2} accessibilityRole="header">
        Riwayat pengecekan
      </Text>
      {hs.length === 0 && <Text style={s.p}>Belum ada riwayat.</Text>}
      {hs.map((h) => (
        <View key={h.id} style={s.card}>
          <Text style={s.bold}>{h.type}</Text>
          <Text style={s.p}>{h.date}</Text>
          <Text style={{ color: C.text }}>{h.note}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = themed(() => StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 10,
  },
}));
