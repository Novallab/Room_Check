import React, { memo, useCallback, useMemo, useState } from 'react';
import { Alert, FlatList, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Btn, C, Inspection, s, T } from './shared';

const PAGE_SIZE = 10; // pagination: tampilkan bertahap, bukan seluruh riwayat sekaligus

const HistoryItem = memo(function HistoryItem({ h }: { h: Inspection }) {
  return (
    <View style={s.card}>
      <Text style={s.bold}>Kamar {h.roomNo} · {h.type}</Text>
      <Text style={s.p}>{h.date}</Text><Text style={s.p}>{h.note}</Text>
      {h.photos && h.photos.length > 0 && (
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
          {h.photos.slice(0, 4).map((p) => (
            <Image key={p.uri} source={{ uri: p.uri }} style={{ width: 56, height: 56, borderRadius: 8 }} contentFit="cover" recyclingKey={p.uri} accessibilityLabel={`Foto bukti ${p.item}`} />
          ))}
          {h.photos.length > 4 && <Text style={{ alignSelf: 'center', color: C.muted, fontSize: 12 }}>+{h.photos.length - 4}</Text>}
        </View>
      )}
      {h.by ? <Text style={{ color: T('#475569'), fontSize: 12, marginTop: 2 }}>Oleh: {h.by}</Text> : null}
    </View>
  );
});

const keyOf = (h: Inspection) => h.id;

function HistoryScreen({ history }: { history: Inspection[] }) {
  const [shown, setShown] = useState(PAGE_SIZE);
  const data = useMemo(() => history.slice(0, shown), [history, shown]);
  const hasMore = shown < history.length;
  const loadMore = useCallback(() => setShown((n) => n + PAGE_SIZE), []);
  const renderItem = useCallback(({ item }: { item: Inspection }) => <HistoryItem h={item} />, []);

  return (
    <FlatList
      data={data}
      keyExtractor={keyOf}
      renderItem={renderItem}
      contentContainerStyle={s.page}
      initialNumToRender={PAGE_SIZE}
      windowSize={7}
      onEndReachedThreshold={0.4}
      onEndReached={hasMore ? loadMore : undefined}
      ListHeaderComponent={
        <View style={{ marginBottom: 14 }}>
          <Text style={s.h1} accessibilityRole="header">Riwayat Pengecekan</Text>
          <Btn label="Ekspor ke PDF" outline onPress={() => Alert.alert('Ekspor PDF', 'Akan dibuat dengan expo-print pada pengembangan berikutnya.')} />
        </View>
      }
      ListFooterComponent={
        <View style={{ alignItems: 'center', paddingVertical: 8 }}>
          <Text style={s.p}>Menampilkan {data.length} dari {history.length}</Text>
          {hasMore && <Btn label="Muat lebih banyak" outline onPress={loadMore} />}
        </View>
      }
    />
  );
}

export default memo(HistoryScreen);
