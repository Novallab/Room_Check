import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Btn, C, Chip, T } from '../shared';
import { PerfRecord, useAppStore } from '../store';
import { RUN_MS } from './benchmarkData';
import { OptimizedDashboard, UnoptimizedDashboard } from './Dashboards';
import { acquireSampler, cancelRecording, startRecording, stopRecording } from './perfMonitor';
import { getCounters, resetCounters } from './renderCounter';

type Mode = 'before' | 'after';

// ✓ Countdown dipisah ke komponen sendiri agar tidak memicu render dashboard saat pengukuran
function Countdown({ active }: { active: boolean }) {
  const [left, setLeft] = useState(Math.round(RUN_MS / 1000));
  useEffect(() => {
    if (!active) { setLeft(Math.round(RUN_MS / 1000)); return; }
    const id = setInterval(() => setLeft((l) => Math.max(0, l - 1)), 1000);
    return () => clearInterval(id);
  }, [active]);
  return <Text style={{ color: C.muted, fontSize: 13 }}>{active ? `Mengukur… ${left} dtk` : `Uji ${Math.round(RUN_MS / 1000)} detik`}</Text>;
}

export default function RenderingLab() {
  const [mode, setMode] = useState<Mode>('before');
  const [live, setLive] = useState(false);
  const [running, setRunning] = useState(false);
  const [last, setLast] = useState<{ mode: Mode; rec: PerfRecord } | null>(null);
  const setPerfRecord = useAppStore((st) => st.setPerfRecord);

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const release = useRef<(() => void) | null>(null);

  // Cleanup: hentikan timer, sampler, dan rekaman bila layar ditinggalkan di tengah pengukuran
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
    release.current?.();
    cancelRecording();
  }, []);

  const run = () => {
    if (running) return;
    const runMode = mode;
    setLast(null);
    setRunning(true);
    resetCounters();
    release.current = acquireSampler();
    startRecording();
    setLive(true);

    timer.current = setTimeout(() => {
      setLive(false);
      const sum = stopRecording();
      release.current?.();
      release.current = null;
      const c = getCounters();
      const rec: PerfRecord = {
        at: new Date().toLocaleString('id-ID'),
        durationS: sum.durationS,
        avgFps: sum.avgFps, minFps: sum.minFps, avgLagMs: sum.avgLagMs, maxLagMs: sum.maxLagMs,
        rowRenders: c.rows, commits: c.commits, renderMs: c.renderMs,
        heapDeltaMb: sum.heapDeltaMb,
        cpuPct: null, ramMb: null,
      };
      setLast({ mode: runMode, rec });
      setPerfRecord(runMode === 'before' ? 'baseline' : 'after', rec);
      setRunning(false);
    }, RUN_MS);
  };

  return (
    <View style={{ flex: 1, padding: 16, paddingBottom: 8 }}>
      <Text style={{ fontSize: 13, color: C.muted, marginBottom: 8 }}>
        Task 02 — bandingkan dua implementasi dashboard yang sama. Jalankan uji pada KEDUA mode, lalu lihat tab Hasil.
      </Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }}>
        <Chip label="Sebelum optimasi" active={mode === 'before'} onPress={() => !running && setMode('before')} />
        <Chip label="Sesudah optimasi" active={mode === 'after'} onPress={() => !running && setMode('after')} />
      </ScrollView>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 4 }}>
        <View style={{ flex: 1 }}>
          <Btn label={running ? 'Sedang mengukur…' : `Jalankan uji (${mode === 'before' ? 'baseline' : 'setelah'})`} onPress={run} hint="Mengukur FPS, lag, dan jumlah render selama 6 detik" />
        </View>
      </View>
      <View style={{ marginTop: 6, marginBottom: 8 }}>
        <Countdown active={running} />
        {last ? (
          <Text style={{ color: T('#166534'), fontWeight: '700', fontSize: 13, marginTop: 2 }}>
            ✓ {last.mode === 'before' ? 'Baseline' : 'Setelah optimasi'} tersimpan: {last.rec.avgFps} FPS · lag {last.rec.avgLagMs} ms · {last.rec.rowRenders} render baris
          </Text>
        ) : (
          <Text style={{ color: C.muted, fontSize: 12, marginTop: 2 }}>
            {mode === 'before'
              ? 'Sebelum: hitung ulang + render ulang seluruh 250 baris di setiap tick.'
              : 'Sesudah: useMemo, useCallback, React.memo, FlatList, dan komponen ticker terpisah.'}
          </Text>
        )}
      </View>

      <View style={{ flex: 1 }}>
        {mode === 'before' ? <UnoptimizedDashboard key="before" live={live} /> : <OptimizedDashboard key="after" live={live} />}
      </View>
    </View>
  );
}
