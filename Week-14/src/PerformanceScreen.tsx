import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import LeakLab from './perf/LeakLab';
import { LiveMonitorCard } from './perf/MonitorSection';
import RenderingLab from './perf/RenderingLab';
import ResultsSection from './perf/ResultsSection';
import { C, Chip, s, T } from './shared';

type Section = 'monitor' | 'render' | 'memory' | 'result';

const COMMANDS = [
  ['RAM aplikasi', 'npm run perf:mem'],
  ['CPU aplikasi', 'npm run perf:cpu'],
  ['Frame / jank', 'npm run perf:gfx'],
  ['Reset statistik frame', 'npm run perf:gfx:reset'],
];

function Code({ children }: { children: string }) {
  return (
    <View style={{ backgroundColor: T('#0F172A'), borderRadius: 10, padding: 10, marginTop: 6 }}>
      <Text selectable style={{ color: T('#E2E8F0'), fontFamily: 'monospace', fontSize: 12 }}>{children}</Text>
    </View>
  );
}

function MonitorTab() {
  return (
    <ScrollView contentContainerStyle={s.page}>
      <Text style={s.h1} accessibilityRole="header">Performa</Text>
      <Text style={s.p}>Sprint 11 — ukur dulu sebelum mengoptimalkan.</Text>

      <Text style={s.h2} accessibilityRole="header">Task 01 · Monitor performa</Text>
      <LiveMonitorCard />

      <View style={s.card}>
        <Text style={s.bold}>Cara mencatat baseline</Text>
        {[
          'Jalankan aplikasi di perangkat yang sama untuk semua pengukuran.',
          'Buka tab Rendering → mode "Sebelum optimasi" → Jalankan uji (FPS, lag, dan jumlah render tercatat otomatis).',
          'Saat uji berjalan, jalankan npm run perf:cpu dan npm run perf:mem di terminal, lalu isi CPU & RAM di tab Hasil.',
          'Ulangi pada mode "Sesudah optimasi" dan bandingkan.',
        ].map((t, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
            <Text style={{ fontWeight: '800', color: C.accent }}>{i + 1}.</Text>
            <Text style={[s.p, { flex: 1 }]}>{t}</Text>
          </View>
        ))}
      </View>

      <Text style={s.h2} accessibilityRole="header">Alat profiling</Text>
      <View style={s.card}>
        <Text style={s.bold}>Perf Monitor bawaan</Text>
        <Text style={s.p}>Goyang perangkat (atau Ctrl+M / Cmd+D di emulator) → "Show Perf Monitor": menampilkan RAM serta FPS UI dan JS.</Text>
      </View>
      <View style={s.card}>
        <Text style={s.bold}>React Native DevTools + React Profiler</Text>
        <Text style={s.p}>Di terminal Metro tekan huruf j. Buka tab Profiler → Record → gunakan aplikasi → Stop untuk melihat komponen yang sering re-render.</Text>
      </View>
      <View style={s.card}>
        <Text style={s.bold}>Perintah terminal (Android, kabel USB + adb)</Text>
        {COMMANDS.map(([label, cmd]) => (
          <View key={cmd} style={{ marginTop: 8 }}>
            <Text style={{ color: C.muted, fontSize: 12 }}>{label}</Text>
            <Code>{cmd}</Code>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

function MemoryTab({ onCycleDone }: { onCycleDone: (k: 'leaky' | 'clean') => void }) {
  return (
    <ScrollView contentContainerStyle={s.page}>
      <Text style={s.h2} accessibilityRole="header">Task 03 · Cegah memory leak</Text>
      <Text style={s.p}>
        Widget dibuka dan ditutup 10×. Versi bocor membuat timer, listener, dan request yang tidak dilepas; versi benar membersihkannya di cleanup useEffect.
      </Text>
      <View style={{ height: 8 }} />
      <LeakLab onCycleDone={onCycleDone} />
    </ScrollView>
  );
}

export default function PerformanceScreen() {
  const [section, setSection] = useState<Section>('monitor');
  const [leakDemo, setLeakDemo] = useState(false);
  const [cleanDemo, setCleanDemo] = useState(false);

  return (
    <View style={{ flex: 1 }}>
      <View style={{ paddingTop: 12, paddingHorizontal: 16 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <Chip label="1 Monitor" active={section === 'monitor'} onPress={() => setSection('monitor')} />
          <Chip label="2 Rendering" active={section === 'render'} onPress={() => setSection('render')} />
          <Chip label="3 Memory" active={section === 'memory'} onPress={() => setSection('memory')} />
          <Chip label="Hasil & Demo" active={section === 'result'} onPress={() => setSection('result')} />
        </ScrollView>
      </View>

      {section === 'monitor' && <MonitorTab />}
      {section === 'render' && <RenderingLab />}
      {section === 'memory' && (
        <MemoryTab onCycleDone={(k) => (k === 'leaky' ? setLeakDemo(true) : setCleanDemo(true))} />
      )}
      {section === 'result' && (
        <ScrollView contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
          <ResultsSection leakDemo={leakDemo} cleanDemo={cleanDemo} />
        </ScrollView>
      )}
    </View>
  );
}
