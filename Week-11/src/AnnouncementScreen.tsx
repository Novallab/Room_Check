import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Announcement } from './announcements';
import { Btn, C, s } from './shared';

// Halaman tujuan deep link dari notifikasi (slide 10: "Detail Pengumuman")
export default function AnnouncementDetail({ item, onBack }: { item: Announcement; onBack: () => void }) {
  return (
    <ScrollView contentContainerStyle={s.page}>
      <Btn label="Kembali" outline onPress={onBack} />
      <Text style={[s.h1, { marginTop: 16 }]} accessibilityRole="header">Detail Pengumuman</Text>
      <View style={[s.card, { marginTop: 12 }]}>
        <Text style={{ fontSize: 28 }}>📢</Text>
        <Text style={[s.bold, { marginTop: 6 }]}>{item.title}</Text>
        <Text style={[s.p, { marginTop: 2 }]}>{item.date}</Text>
        <Text style={{ color: C.text, fontSize: 15, lineHeight: 22, marginTop: 10 }}>{item.body}</Text>
      </View>
    </ScrollView>
  );
}
