import React, { useEffect, useState } from 'react';
import { Alert, Text, TextInput, View } from 'react-native';
import { Badge, Btn, C, s, T } from '../shared';
import { PerfRecord, useAppStore } from '../store';

type Row = { label: string; key: keyof PerfRecord; unit: string; better: 'higher' | 'lower'; digits?: number };
const ROWS: Row[] = [
  { label: 'FPS rata-rata (JS)', key: 'avgFps', unit: 'fps', better: 'higher' },
  { label: 'FPS terendah', key: 'minFps', unit: 'fps', better: 'higher' },
  { label: 'Lag rata-rata', key: 'avgLagMs', unit: 'ms', better: 'lower' },
  { label: 'Lag maksimum', key: 'maxLagMs', unit: 'ms', better: 'lower' },
  { label: 'Render baris', key: 'rowRenders', unit: '×', better: 'lower' },
  { label: 'Commit React', key: 'commits', unit: '×', better: 'lower' },
  { label: 'Waktu render total', key: 'renderMs', unit: 'ms', better: 'lower' },
  { label: 'Perubahan JS heap', key: 'heapDeltaMb', unit: 'MB', better: 'lower' },
  { label: 'CPU (input manual)', key: 'cpuPct', unit: '%', better: 'lower' },
  { label: 'RAM (input manual)', key: 'ramMb', unit: 'MB', better: 'lower' },
];

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const fmt = (v: number | null, unit: string) => (v === null ? '—' : `${v} ${unit}`);

function Cell({ text, bold }: { text: string; bold?: boolean }) {
  return <Text style={{ flex: 1, textAlign: 'center', color: C.text, fontWeight: bold ? '800' : '500', fontSize: 13 }}>{text}</Text>;
}

function ManualInputs({ kind, label, rec }: { kind: 'baseline' | 'after'; label: string; rec: PerfRecord }) {
  const patch = useAppStore((st) => st.patchPerfRecord);
  const [cpu, setCpu] = useState(rec.cpuPct === null ? '' : String(rec.cpuPct));
  const [ram, setRam] = useState(rec.ramMb === null ? '' : String(rec.ramMb));
  useEffect(() => { setCpu(rec.cpuPct === null ? '' : String(rec.cpuPct)); setRam(rec.ramMb === null ? '' : String(rec.ramMb)); }, [rec.at]);
  const parse = (v: string) => { const n = parseFloat(v.replace(',', '.')); return Number.isFinite(n) ? n : null; };
  return (
    <View style={{ marginTop: 8 }}>
      <Text style={{ fontWeight: '700', color: C.text, marginBottom: 6 }}>{label}</Text>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <TextInput style={[s.input, { flex: 1 }]} value={cpu} onChangeText={setCpu} onEndEditing={() => patch(kind, { cpuPct: parse(cpu) })} keyboardType="decimal-pad" placeholder="CPU %" accessibilityLabel={`CPU persen ${label}`} />
        <TextInput style={[s.input, { flex: 1 }]} value={ram} onChangeText={setRam} onEndEditing={() => patch(kind, { ramMb: parse(ram) })} keyboardType="decimal-pad" placeholder="RAM MB" accessibilityLabel={`RAM megabyte ${label}`} />
      </View>
    </View>
  );
}

export default function ResultsSection({ leakDemo, cleanDemo }: { leakDemo: boolean; cleanDemo: boolean }) {
  const baseline = useAppStore((st) => st.perf.baseline);
  const after = useAppStore((st) => st.perf.after);
  const clearPerf = useAppStore((st) => st.clearPerf);

  const checklist: [string, boolean][] = [
    ['Aplikasi RoomCheck dijalankan', true],
    ['Performa awal diukur (baseline)', !!baseline],
    ['FPS, CPU, dan RAM ditampilkan', !!baseline && (baseline.cpuPct !== null || baseline.ramMb !== null)],
    ['Komponen re-render diidentifikasi', !!baseline && baseline.rowRenders > 0],
    ['Hasil optimasi rendering ditunjukkan', !!after],
    ['Resource cleanup didemonstrasikan (bocor vs bersih)', leakDemo && cleanDemo],
    ['Hasil sebelum/sesudah dibandingkan', !!baseline && !!after],
  ];
  const done = checklist.filter(([, ok]) => ok).length;

  const reset = () =>
    Alert.alert('Hapus hasil pengukuran?', 'Baseline dan hasil setelah optimasi akan dihapus.', [
      { text: 'Batal', style: 'cancel' },
      { text: 'Hapus', style: 'destructive', onPress: clearPerf },
    ]);

  return (
    <View>
      <Text style={s.h2} accessibilityRole="header">Perbandingan sebelum / sesudah</Text>
      {!baseline && !after ? (
        <View style={s.card}>
          <Text style={s.p}>Belum ada data. Buka tab Rendering, jalankan uji pada mode "Sebelum optimasi" lalu "Sesudah optimasi".</Text>
        </View>
      ) : (
        <View style={s.card}>
          <View style={{ flexDirection: 'row', paddingBottom: 6, borderBottomWidth: 1, borderColor: C.line }}>
            <Text style={{ flex: 1.3, fontWeight: '800', color: C.muted, fontSize: 12 }}>Metrik</Text>
            <Cell text="Sebelum" bold />
            <Cell text="Sesudah" bold />
            <Cell text="Selisih" bold />
          </View>
          {ROWS.map((r) => {
            const a = baseline ? num(baseline[r.key]) : null;
            const b = after ? num(after[r.key]) : null;
            let diff = '—';
            let good: boolean | null = null;
            if (a !== null && b !== null) {
              const d = Math.round((b - a) * 10) / 10;
              good = d === 0 ? null : r.better === 'higher' ? d > 0 : d < 0;
              const pct = a !== 0 ? ` (${d > 0 ? '+' : ''}${Math.round((d / Math.abs(a)) * 100)}%)` : '';
              diff = `${d > 0 ? '+' : ''}${d}${pct}`;
            }
            return (
              <View key={r.key} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 7, borderBottomWidth: 1, borderColor: T('#EEF2F7') }}>
                <Text style={{ flex: 1.3, color: C.text, fontSize: 13 }}>{r.label}</Text>
                <Cell text={fmt(a, r.unit)} />
                <Cell text={fmt(b, r.unit)} />
                <Text style={{ flex: 1, textAlign: 'center', fontSize: 12, fontWeight: '700', color: good === null ? C.muted : good ? T('#166534') : T('#B91C1C') }}>
                  {good === true ? '✓ ' : good === false ? '✗ ' : ''}{diff}
                </Text>
              </View>
            );
          })}
          <Text style={{ color: C.muted, fontSize: 12, marginTop: 8 }}>
            Diukur {baseline?.at ?? '—'} / {after?.at ?? '—'} pada perangkat yang sama. FPS adalah FPS thread JavaScript.
          </Text>
        </View>
      )}

      {(baseline || after) && (
        <>
          <Text style={s.h2} accessibilityRole="header">CPU & RAM (dari alat profiling)</Text>
          <View style={s.card}>
            <Text style={s.p}>
              CPU dan RAM proses tidak bisa dibaca dari JavaScript. Ukur dengan <Text style={{ fontWeight: '700' }}>npm run perf:cpu</Text> dan <Text style={{ fontWeight: '700' }}>npm run perf:mem</Text> (atau Android Studio Profiler) saat uji berjalan, lalu isi angkanya di sini.
            </Text>
            {baseline && <ManualInputs kind="baseline" label="Sebelum optimasi" rec={baseline} />}
            {after && <ManualInputs kind="after" label="Sesudah optimasi" rec={after} />}
          </View>
        </>
      )}

      <Text style={s.h2} accessibilityRole="header">Validasi demo</Text>
      <View style={s.card}>
        <View style={s.row}>
          <Text style={s.bold}>Kriteria terpenuhi</Text>
          <Badge label={`${done} / ${checklist.length}`} bg={done === checklist.length ? T('#DCFCE7') : T('#FEF3C7')} fg={done === checklist.length ? T('#166534') : T('#92400E')} />
        </View>
        {checklist.map(([label, ok]) => (
          <View key={label} style={{ flexDirection: 'row', gap: 10, alignItems: 'center', marginTop: 10 }}>
            <Text style={{ fontSize: 18 }}>{ok ? '✅' : '⬜'}</Text>
            <Text style={{ flex: 1, color: ok ? C.text : C.muted }}>{label}</Text>
          </View>
        ))}
        <Text style={{ color: C.muted, fontSize: 12, marginTop: 10 }}>Centang terisi otomatis setelah Anda menjalankan langkahnya.</Text>
      </View>
      <Btn label="Hapus hasil pengukuran" outline onPress={reset} />
    </View>
  );
}
