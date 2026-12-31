import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import { OptimizedPhoto, PhotoError, discardPhoto, formatBytes, pickPhoto, savedPercent, takePhoto } from './imageService';
import { Btn, C, Chip, IS, ITEMS, ItemState, Room, s, T } from './shared';
import { useAppStore } from './store';

type Result = { type: string; states: Record<string, ItemState>; photos: Record<string, OptimizedPhoto>; note: string };

export default function ChecklistScreen({ room, onCancel, onSave }: { room: Room; onCancel: () => void; onSave: (r: Result) => void }) {
  const defaultType = useAppStore((st) => st.settings.defaultInspectionType); // preferensi tersimpan
  const [type, setType] = useState<string>(defaultType);
  const [states, setStates] = useState<Record<string, ItemState>>(Object.fromEntries(ITEMS.map((i) => [i, 'Baik' as ItemState])));
  const [photos, setPhotos] = useState<Record<string, OptimizedPhoto>>({});
  const [busyItem, setBusyItem] = useState<string | null>(null);
  const saved = useRef(false);
  const photosRef = useRef(photos);
  photosRef.current = photos;

  // Cleanup: foto yang belum disimpan (inspeksi dibatalkan / layar ditinggalkan) dihapus agar tidak jadi file yatim
  useEffect(() => () => {
    if (!saved.current) Object.values(photosRef.current).forEach((p) => discardPhoto(p.uri));
  }, []);
  const [note, setNote] = useState('');
  const opts: ItemState[] = ['Baik', 'Perlu Perbaikan', 'Rusak'];

  // Foto bukti sungguhan: kamera / galeri → di-resize (720 px) & dikompres (JPEG 0.7) sebelum disimpan
  const addPhoto = async (item: string, source: 'camera' | 'library') => {
    if (busyItem) return;
    setBusyItem(item);
    try {
      const p = source === 'camera' ? await takePhoto() : await pickPhoto();
      if (!p) return;
      if (photos[item]) discardPhoto(photos[item].uri); // ganti foto lama
      setPhotos((prev) => ({ ...prev, [item]: p }));
    } catch (e: unknown) {
      Alert.alert('Foto belum bisa diambil', e instanceof PhotoError ? e.message : 'Terjadi kendala saat memproses foto. Silakan coba lagi.');
    } finally {
      setBusyItem(null);
    }
  };
  const removePhoto = (item: string) => {
    if (photos[item]) discardPhoto(photos[item].uri);
    setPhotos((prev) => { const n = { ...prev }; delete n[item]; return n; });
  };

  return (
    <ScrollView contentContainerStyle={s.page}>
      <Text style={s.h1} accessibilityRole="header">Inspeksi Kamar {room.no}</Text>
      <Text style={[s.h2, { marginTop: 14 }]}>Jenis pengecekan</Text>
      <View style={{ flexDirection: 'row' }}>{['Check-in', 'Check-out', 'Rutin'].map((t) => <Chip key={t} label={t} active={type === t} onPress={() => setType(t)} />)}</View>
      <Text style={s.h2}>Checklist</Text>
      {ITEMS.map((i) => (
        <View key={i} style={s.card}>
          <Text style={s.bold}>{i}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 8, gap: 8 }}>
            {opts.map((o) => (
              <Pressable key={o} onPress={() => setStates({ ...states, [i]: o })} accessibilityRole="radio"
                accessibilityLabel={`${i}: ${o}`} accessibilityState={{ selected: states[i] === o }}
                style={{ minHeight: 44, paddingHorizontal: 12, borderRadius: 12, justifyContent: 'center', borderWidth: 2,
                  borderColor: states[i] === o ? IS[o].fg : C.line, backgroundColor: states[i] === o ? IS[o].bg : T('#fff') }}>
                <Text style={{ fontWeight: '700', color: states[i] === o ? IS[o].fg : C.muted }}>{o}</Text>
              </Pressable>
            ))}
          </View>
          {busyItem === i ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, marginTop: 8 }}>
              <ActivityIndicator color={C.accent} />
              <Text style={s.p}>Mengoptimalkan foto…</Text>
            </View>
          ) : photos[i] ? (
            <View style={{ flexDirection: 'row', gap: 12, marginTop: 10, alignItems: 'center' }}>
              <Image source={{ uri: photos[i].uri }} style={{ width: 96, height: Math.round((96 * photos[i].height) / photos[i].width), borderRadius: 8 }}
                contentFit="cover" accessibilityLabel={`Foto bukti ${i}`} recyclingKey={photos[i].uri} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: C.text, fontWeight: '700', fontSize: 13 }}>{photos[i].width}×{photos[i].height} px</Text>
                <Text style={{ color: C.muted, fontSize: 12 }}>
                  {formatBytes(photos[i].originalBytes)} → {formatBytes(photos[i].optimizedBytes)}
                  {savedPercent(photos[i]) !== null ? ` (hemat ${savedPercent(photos[i])}%)` : ''}
                </Text>
                <View style={{ flexDirection: 'row', gap: 16 }}>
                  <Pressable onPress={() => addPhoto(i, 'camera')} accessibilityRole="button" accessibilityLabel={`Ganti foto ${i}`} style={{ minHeight: 44, justifyContent: 'center' }}>
                    <Text style={{ color: C.accent, fontWeight: '700' }}>Ganti</Text>
                  </Pressable>
                  <Pressable onPress={() => removePhoto(i)} accessibilityRole="button" accessibilityLabel={`Hapus foto ${i}`} style={{ minHeight: 44, justifyContent: 'center' }}>
                    <Text style={{ color: T('#B91C1C'), fontWeight: '700' }}>Hapus</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          ) : (
            <View style={{ flexDirection: 'row', gap: 20, marginTop: 4 }}>
              <Pressable onPress={() => addPhoto(i, 'camera')} accessibilityRole="button" accessibilityLabel={`Ambil foto ${i} dengan kamera`} style={{ minHeight: 44, justifyContent: 'center' }}>
                <Text style={{ color: C.accent, fontWeight: '700' }}>📷 Ambil foto</Text>
              </Pressable>
              <Pressable onPress={() => addPhoto(i, 'library')} accessibilityRole="button" accessibilityLabel={`Pilih foto ${i} dari galeri`} style={{ minHeight: 44, justifyContent: 'center' }}>
                <Text style={{ color: C.accent, fontWeight: '700' }}>🖼️ Galeri</Text>
              </Pressable>
            </View>
          )}
        </View>
      ))}
      <Text style={s.h2}>Catatan</Text>
      <TextInput style={[s.input, { minHeight: 80, textAlignVertical: 'top', paddingTop: 10 }]} multiline value={note} onChangeText={setNote}
        placeholder="Tambahkan catatan (opsional)" accessibilityLabel="Catatan inspeksi" />
      <Btn label="Simpan Inspeksi" onPress={() => { saved.current = true; onSave({ type, states, photos, note }); Alert.alert('Tersimpan', `Inspeksi kamar ${room.no} berhasil disimpan.`); }} />
      <Btn label="Batal" outline onPress={onCancel} />
    </ScrollView>
  );
}
export type { Result };
