import React, { Profiler, memo, useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Badge, C, RS, T, themed } from '../shared';
import { DATA, ROW_GAP, ROW_HEIGHT, ScoredItem, TICK_MS, scoreAndSort } from './benchmarkData';
import { countRowRender, onProfile } from './renderCounter';

/**
 * Dua dashboard dengan TAMPILAN YANG SAMA tetapi implementasi berbeda.
 * Beban uji: counter "live" bertambah tiap 150 ms (seperti dashboard yang menerima data real-time).
 *
 *   SEBELUM → setiap tick, seluruh daftar dihitung ulang & dirender ulang.
 *   SESUDAH → hanya counter yang berubah; daftar tidak disentuh.
 */

// ---------- Tampilan baris (dipakai bersama) ----------
function RowView({ item, selected, onPress }: { item: ScoredItem; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${item.title}, ${item.status}, skor ${item.score}`}
      style={[styles.row, selected && { borderColor: C.primary, backgroundColor: C.soft }]}
    >
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>{item.title}</Text>
        <Text style={styles.sub}>Skor prioritas {item.score}</Text>
      </View>
      <Badge label={item.status} {...RS[item.status]} />
    </Pressable>
  );
}

// =====================================================================================
// SEBELUM OPTIMASI
// =====================================================================================
// ✗ Baris bukan React.memo → ikut render ulang setiap parent render
// ✗ onPress dibuat ulang (arrow function inline) di setiap render
function RowPlain({ item, selected, onPress }: { item: ScoredItem; selected: boolean; onPress: () => void }) {
  countRowRender();
  return <RowView item={item} selected={selected} onPress={onPress} />;
}

export function UnoptimizedDashboard({ live }: { live: boolean }) {
  const [tick, setTick] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    if (!live) return;
    const id = setInterval(() => setTick((t) => t + 1), TICK_MS);
    return () => clearInterval(id);
  }, [live]);

  // ✗ Perhitungan berat dijalankan ulang di SETIAP render (setiap tick), hasilnya sama
  const rows = scoreAndSort(DATA);

  return (
    <Profiler id="dashboard-sebelum" onRender={onProfile}>
      <View style={styles.wrap}>
        <Text style={styles.live}>● Live counter: {tick} · {rows.length} baris</Text>
        {/* ✗ ScrollView + map: seluruh 250 baris dibuat sekaligus */}
        <ScrollView contentContainerStyle={{ padding: 10 }}>
          {rows.map((r) => (
            <RowPlain key={r.id} item={r} selected={selected === r.id} onPress={() => setSelected(r.id)} />
          ))}
        </ScrollView>
      </View>
    </Profiler>
  );
}

// =====================================================================================
// SESUDAH OPTIMASI
// =====================================================================================
// ✓ Component separation: state "tick" hidup di komponen kecil sendiri
const LiveTicker = memo(function LiveTicker({ live, count }: { live: boolean; count: number }) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!live) return;
    const id = setInterval(() => setTick((t) => t + 1), TICK_MS);
    return () => clearInterval(id);
  }, [live]);
  return <Text style={styles.live}>● Live counter: {tick} · {count} baris</Text>;
});

// ✓ React.memo: baris hanya render ulang bila item / selected / onSelect berubah
const RowMemo = memo(function RowMemo({ item, selected, onSelect }: { item: ScoredItem; selected: boolean; onSelect: (id: string) => void }) {
  countRowRender();
  return <RowView item={item} selected={selected} onPress={() => onSelect(item.id)} />;
});

const keyExtractor = (it: ScoredItem) => it.id;
const getItemLayout = (_: unknown, index: number) => ({
  length: ROW_HEIGHT + ROW_GAP,
  offset: (ROW_HEIGHT + ROW_GAP) * index,
  index,
});

export function OptimizedDashboard({ live }: { live: boolean }) {
  const [selected, setSelected] = useState<string | null>(null);

  // ✓ useMemo: dihitung sekali, bukan setiap render
  const rows = useMemo(() => scoreAndSort(DATA), []);
  // ✓ useCallback: referensi fungsi stabil → React.memo pada baris efektif
  const onSelect = useCallback((id: string) => setSelected(id), []);
  const renderItem = useCallback(
    ({ item }: { item: ScoredItem }) => <RowMemo item={item} selected={selected === item.id} onSelect={onSelect} />,
    [selected, onSelect]
  );

  return (
    <Profiler id="dashboard-sesudah" onRender={onProfile}>
      <View style={styles.wrap}>
        <LiveTicker live={live} count={rows.length} />
        {/* ✓ FlatList: hanya baris yang terlihat (windowing) yang dirender */}
        <FlatList
          data={rows}
          extraData={selected}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          getItemLayout={getItemLayout}
          initialNumToRender={10}
          maxToRenderPerBatch={10}
          windowSize={5}
          removeClippedSubviews
          contentContainerStyle={{ padding: 10 }}
        />
      </View>
    </Profiler>
  );
}

const styles = themed(() => StyleSheet.create({
  wrap: { flex: 1, backgroundColor: T('#fff'), borderRadius: 14, borderWidth: 1, borderColor: C.line, overflow: 'hidden' },
  live: { padding: 10, fontWeight: '700', color: C.accent, backgroundColor: T('#EFF6FF') },
  row: {
    height: ROW_HEIGHT, marginBottom: ROW_GAP, flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, borderColor: C.line, backgroundColor: C.card,
  },
  title: { fontSize: 15, fontWeight: '700', color: C.text },
  sub: { fontSize: 12, color: C.muted },
}));
