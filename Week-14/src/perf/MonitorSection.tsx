import React, { memo, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Badge, C, s, T } from '../shared';
import { LiveMetrics, acquireSampler, subscribeLive } from './perfMonitor';
import { getStartupMs } from './startup';

const fpsColor = (f: number) => (f >= 50 ? T('#166534') : f >= 30 ? T('#92400E') : T('#B91C1C'));

function Tile({ label, value, unit, color }: { label: string; value: string; unit: string; color?: string }) {
  return (
    <View style={{ flex: 1, backgroundColor: T('#F8FAFC'), borderRadius: 12, borderWidth: 1, borderColor: C.line, padding: 10, alignItems: 'center' }}>
      <Text style={{ fontSize: 11, color: C.muted, fontWeight: '700' }}>{label}</Text>
      <Text style={{ fontSize: 24, fontWeight: '800', color: color ?? C.text }}>{value}</Text>
      <Text style={{ fontSize: 11, color: C.muted }}>{unit}</Text>
    </View>
  );
}

// ✓ Komponen terpisah: pembaruan 2×/detik hanya merender kartu ini, bukan seluruh layar
export const LiveMonitorCard = memo(function LiveMonitorCard() {
  const [m, setM] = useState<LiveMetrics>({ fps: 0, lagMs: 0, maxLagMs: 0, heapMb: null });

  useEffect(() => {
    const release = acquireSampler();        // subscribe
    const off = subscribeLive(setM);
    return () => { off(); release(); };      // cleanup: sampler berhenti bila tidak ada pemakai
  }, []);

  const startup = getStartupMs();
  return (
    <View style={s.card}>
      <View style={s.row}>
        <Text style={s.bold}>Monitor langsung (JS)</Text>
        <Badge label="● LIVE" bg={T('#DCFCE7')} fg={T('#166534')} />
      </View>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
        <Tile label="FPS" value={String(m.fps)} unit="frame/detik" color={fpsColor(m.fps)} />
        <Tile label="LAG" value={String(m.lagMs)} unit={`ms · maks ${m.maxLagMs}`} />
        <Tile label="JS HEAP" value={m.heapMb === null ? 'n/a' : String(m.heapMb)} unit="MB" />
      </View>
      <Text style={{ color: C.muted, fontSize: 12, marginTop: 8 }}>
        Startup (JS → UI siap): {startup === null ? '—' : `${startup} ms`}
      </Text>
      {m.heapMb === null && (
        <Text style={{ color: C.muted, fontSize: 12, marginTop: 2 }}>Runtime ini tidak membuka data heap; gunakan Perf Monitor / adb untuk RAM.</Text>
      )}
    </View>
  );
});
