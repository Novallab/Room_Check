import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AppState, Text, View } from 'react-native';
import { Badge, Btn, C, s, T } from '../shared';
import { readHeapMb } from './perfMonitor';
import { disposeAll, getResourceSnapshot, subscribeResources, track } from './resourceTracker';

const BLOB_BYTES = 20000 * 8; // ± 160 KB per widget (perkiraan)
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Simulasi network request lambat (8 detik) yang bisa dibatalkan lewat AbortSignal. */
function slowRequest(signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, 8000);
    signal.addEventListener('abort', () => { clearTimeout(t); reject(new Error('dibatalkan')); });
  });
}

function WidgetBox({ label, color }: { label: string; color: string }) {
  return (
    <View style={{ backgroundColor: color, borderRadius: 12, padding: 10, marginTop: 10 }}>
      <Text style={{ color: C.text, fontWeight: '700' }}>{label}</Text>
    </View>
  );
}

// =====================================================================================
// ✗ VERSI BOCOR — useEffect tanpa cleanup
// =====================================================================================
function LeakyWidget() {
  useEffect(() => {
    const blob = new Array(20000).fill(0).map(() => Math.random()); // data besar yang tertahan closure
    const id = setInterval(() => { blob[0] = Math.random(); }, 500); // ✗ timer tidak dihentikan
    track('timer', () => clearInterval(id), BLOB_BYTES);

    const sub = AppState.addEventListener('change', () => { blob[1] = Date.now(); }); // ✗ listener tidak dilepas
    track('listener', () => sub.remove());

    const ctrl = new AbortController();
    const done = track('request', () => ctrl.abort());
    slowRequest(ctrl.signal).catch(() => {}).finally(done); // ✗ request tidak dibatalkan saat unmount

    // ✗ TIDAK ADA `return () => { ... }`
  }, []);
  return <WidgetBox label="Widget (versi bocor) sedang aktif…" color={T('#FEE2E2')} />;
}

// =====================================================================================
// ✓ VERSI BENAR — semua resource dilepas di cleanup
// =====================================================================================
function CleanWidget() {
  useEffect(() => {
    const blob = new Array(20000).fill(0).map(() => Math.random());
    const id = setInterval(() => { blob[0] = Math.random(); }, 500);
    const releaseTimer = track('timer', () => clearInterval(id), BLOB_BYTES);

    const sub = AppState.addEventListener('change', () => { blob[1] = Date.now(); });
    const releaseListener = track('listener', () => sub.remove());

    const ctrl = new AbortController();
    const releaseRequest = track('request', () => ctrl.abort());
    slowRequest(ctrl.signal).catch(() => {}).finally(releaseRequest);

    return () => { // ✓ cleanup saat komponen unmount
      releaseTimer();
      releaseListener();
      releaseRequest();
    };
  }, []);
  return <WidgetBox label="Widget (versi dibersihkan) sedang aktif…" color={T('#DCFCE7')} />;
}

function Stat({ label, value, bad }: { label: string; value: number | string; bad?: boolean }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', paddingVertical: 8 }}>
      <Text style={{ fontSize: 24, fontWeight: '800', color: bad ? T('#B91C1C') : T('#166534') }}>{value}</Text>
      <Text style={{ fontSize: 11, color: C.muted, textAlign: 'center' }}>{label}</Text>
    </View>
  );
}

type Kind = 'leaky' | 'clean';

export default function LeakLab({ onCycleDone }: { onCycleDone: (k: Kind) => void }) {
  const snap = useSyncExternalStore(subscribeResources, getResourceSnapshot);
  const [mounted, setMounted] = useState<Kind | null>(null);
  const [busy, setBusy] = useState(false);
  const [heap, setHeap] = useState<{ before: number | null; after: number | null } | null>(null);
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []); // cleanup: hentikan loop bila layar ditinggalkan

  const cycle = async (kind: Kind, times = 10) => {
    if (busy) return;
    setBusy(true);
    const before = readHeapMb();
    for (let i = 0; i < times; i++) {
      if (!alive.current) return;
      setMounted(kind);
      await sleep(150);
      if (!alive.current) return;
      setMounted(null);
      await sleep(60);
    }
    await sleep(200);
    if (!alive.current) return;
    setHeap({ before, after: readHeapMb() });
    setBusy(false);
    onCycleDone(kind);
  };

  const leaking = snap.total > 0;

  return (
    <View>
      <View style={s.card}>
        <View style={s.row}>
          <Text style={s.bold}>Resource aktif saat ini</Text>
          <Badge label={leaking ? 'Ada yang tertinggal' : 'Bersih'} bg={leaking ? T('#FEE2E2') : T('#DCFCE7')} fg={leaking ? T('#991B1B') : T('#166534')} />
        </View>
        <View style={{ flexDirection: 'row', marginTop: 6 }}>
          <Stat label="Timer" value={snap.timer} bad={snap.timer > 0} />
          <Stat label="Listener" value={snap.listener} bad={snap.listener > 0} />
          <Stat label="Request berjalan" value={snap.request} bad={snap.request > 0} />
          <Stat label="Memori tertahan (± KB)" value={snap.retainedKb} bad={snap.retainedKb > 0} />
        </View>
        {heap && (
          <Text style={{ color: C.muted, fontSize: 12, marginTop: 4 }}>
            JS heap: {heap.before ?? 'n/a'} MB → {heap.after ?? 'n/a'} MB {heap.before === null ? '(runtime tidak menyediakan data heap)' : '(GC dapat membuat angka naik-turun)'}
          </Text>
        )}
      </View>

      <Btn label={busy ? 'Menjalankan…' : 'Buka & tutup widget BOCOR 10×'} onPress={() => cycle('leaky')} hint="Membuat 10 widget tanpa cleanup" />
      <Btn label={busy ? 'Menjalankan…' : 'Buka & tutup widget DIBERSIHKAN 10×'} outline onPress={() => cycle('clean')} hint="Membuat 10 widget dengan cleanup" />
      <Btn label="Hentikan semua resource bocor (reset demo)" outline onPress={() => disposeAll()} />

      {mounted === 'leaky' && <LeakyWidget />}
      {mounted === 'clean' && <CleanWidget />}

      <Text style={s.h2} accessibilityRole="header">Perbandingan kode</Text>
      <View style={[s.card, { backgroundColor: T('#FEF2F2') }]}>
        <Text style={[s.bold, { color: T('#991B1B') }]}>✗ Tanpa cleanup</Text>
        <Text selectable style={{ fontFamily: 'monospace', fontSize: 12, color: C.text, marginTop: 6 }}>
          {'useEffect(() => {\n  const id = setInterval(tick, 500);\n  const sub = AppState.addEventListener(\n    \'change\', onChange);\n}, []);'}
        </Text>
      </View>
      <View style={[s.card, { backgroundColor: T('#F0FDF4') }]}>
        <Text style={[s.bold, { color: T('#166534') }]}>✓ Dengan cleanup</Text>
        <Text selectable style={{ fontFamily: 'monospace', fontSize: 12, color: C.text, marginTop: 6 }}>
          {'useEffect(() => {\n  const id = setInterval(tick, 500);\n  const sub = AppState.addEventListener(\n    \'change\', onChange);\n  return () => {\n    clearInterval(id);\n    sub.remove();\n  };\n}, []);'}
        </Text>
      </View>
    </View>
  );
}
