import React, { useMemo, useState } from 'react';
import { Alert, ScrollView, Share, Text, TextInput, View } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Device from 'expo-device';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DemoSimulationMode } from './roomService';
import { APP_ENV, DEBUG_MODE, IS_PRODUCTION, apiHost, getConfigIssues } from './env';
import { useLayout } from './layout';
import { ALLOWED_PERMISSIONS, CheckItem, DOD_ITEMS, EXPECTED_APP_ID, QA_ITEMS, SCENARIO_ITEMS, SECURITY_ITEMS } from './releaseData';
import { Badge, Btn, C, Chip, T, s } from './shared';
import { BugSeverity, CheckRecord, CheckStatus, useAppStore } from './store';

type Auto = { ok: boolean; note: string } | null;
const STATUS_LABEL: Record<CheckStatus, string> = { belum: 'Belum', lulus: 'Lulus', gagal: 'Gagal' };
const STATUS_UI: Record<CheckStatus, { bg: string; fg: string }> = {
  belum: { bg: '#F1F5F9', fg: '#475569' },
  lulus: { bg: '#DCFCE7', fg: '#166534' },
  gagal: { bg: '#FEE2E2', fg: '#991B1B' },
};

function Bomb(): never {
  throw new Error('Simulasi error tak terduga (uji ErrorBoundary)');
}

function Progress({ done, total }: { done: number; total: number }) {
  return (
    <View style={{ marginTop: 8 }}>
      <View style={{ height: 8, borderRadius: 4, backgroundColor: T('#E2E8F0'), overflow: 'hidden' }}>
        <View style={{ width: `${(done / total) * 100}%`, height: 8, backgroundColor: done === total ? T('#16A34A') : C.primary }} />
      </View>
    </View>
  );
}

function Row({ label, value, bad }: { label: string; value: string; bad?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 5 }}>
      <Text style={{ color: C.muted, fontSize: 13, flexShrink: 0 }}>{label}</Text>
      <Text selectable style={{ color: bad ? T('#B91C1C') : C.text, fontSize: 13, fontWeight: '600', flex: 1, textAlign: 'right' }}>{value}</Text>
    </View>
  );
}

type CardProps = {
  item: CheckItem & { hint?: string };
  rec: CheckRecord | undefined;
  auto: Auto;
  derived?: { ok: boolean; note: string };
  onChange: (r: CheckRecord) => void;
};

/** Satu kriteria: status + bukti. Status "Lulus" WAJIB disertai bukti pengujian (aturan validasi materi). */
function CheckCard({ item, rec, auto, derived, onChange }: CardProps) {
  const locked = auto !== null || derived !== undefined;
  const status: CheckStatus = auto ? (auto.ok ? 'lulus' : 'gagal') : derived ? (derived.ok ? 'lulus' : 'belum') : rec?.status ?? 'belum';
  const [evidence, setEvidence] = useState(rec?.evidence ?? '');

  const choose = (next: CheckStatus) => {
    if (next === 'lulus' && evidence.trim().length < 3) {
      Alert.alert('Bukti pengujian diperlukan', 'Tulis bukti singkat (perangkat, langkah, hasil) sebelum menandai Lulus. Checklist bukan pengganti pengujian.');
      return;
    }
    onChange({ status: next, evidence: evidence.trim(), at: new Date().toLocaleString('id-ID') });
  };
  const ui = STATUS_UI[status];

  return (
    <View style={s.card}>
      <View style={s.row}>
        <Text style={[s.bold, { flex: 1, fontSize: 15 }]}>{item.text}</Text>
        <Badge label={locked ? `${STATUS_LABEL[status].toUpperCase()} · OTOMATIS` : STATUS_LABEL[status].toUpperCase()} bg={T(ui.bg)} fg={T(ui.fg)} />
      </View>
      {item.hint ? <Text style={[s.p, { fontSize: 13, marginTop: 4 }]}>{item.hint}</Text> : null}
      {locked ? (
        <Text style={{ color: C.muted, fontSize: 12, marginTop: 6 }}>{auto?.note ?? derived?.note}</Text>
      ) : (
        <>
          {auto === null && ['sec2', 'sec5'].includes(item.id) && !IS_PRODUCTION && (
            <Text style={{ color: T('#92400E'), fontSize: 12, marginTop: 6 }}>Build ini bukan production — verifikasi pada build production.</Text>
          )}
          <TextInput
            style={[s.input, { marginTop: 8, minHeight: 44, fontSize: 14 }]}
            value={evidence}
            onChangeText={setEvidence}
            placeholder="Bukti: perangkat, langkah, hasil…"
            accessibilityLabel={`Bukti pengujian: ${item.text}`}
            multiline
          />
          <View style={{ flexDirection: 'row', marginTop: 8 }}>
            {(['belum', 'lulus', 'gagal'] as CheckStatus[]).map((st) => (
              <Chip key={st} label={STATUS_LABEL[st]} active={status === st} onPress={() => choose(st)} />
            ))}
          </View>
          {rec?.at ? <Text style={{ color: C.muted, fontSize: 11 }}>Dicatat {rec.at}</Text> : null}
        </>
      )}
    </View>
  );
}

type Props = { onBack: () => void; onSimulate: (mode: DemoSimulationMode) => void };

export default function ReleaseScreen({ onBack, onSimulate }: Props) {
  const checks = useAppStore((st) => st.release.checks);
  const bugs = useAppStore((st) => st.release.bugs);
  const setCheck = useAppStore((st) => st.setCheck);
  const addBug = useAppStore((st) => st.addBug);
  const removeBug = useAppStore((st) => st.removeBug);
  const clearRelease = useAppStore((st) => st.clearRelease);
  const profile = useAppStore((st) => st.profile);

  const insets = useSafeAreaInsets();
  const layout = useLayout();
  const [crash, setCrash] = useState(false);
  const [bugText, setBugText] = useState('');
  const [bugSev, setBugSev] = useState<BugSeverity>('Sedang');

  // ---------- identitas & konfigurasi ----------
  const cfg = Constants.expoConfig;
  const version = cfg?.version ?? '—';
  const versionCode = cfg?.android?.versionCode ?? '—';
  const buildNumber = cfg?.ios?.buildNumber ?? '—';
  const appId = cfg?.android?.package ?? '—';
  const inExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
  const declaredPerms = (cfg?.android?.permissions ?? []) as string[];
  const unexpectedPerms = declaredPerms.filter((p) => !(p in ALLOWED_PERMISSIONS));
  const issues = getConfigIssues();

  // ---------- evaluasi otomatis ----------
  const auto: Record<string, Auto> = {
    sec2: IS_PRODUCTION ? { ok: !DEBUG_MODE, note: `APP_ENV=production · DEBUG_MODE=${DEBUG_MODE}` } : null,
    sec3: {
      ok: unexpectedPerms.length === 0,
      note: unexpectedPerms.length === 0
        ? `Permission terdaftar sesuai kebutuhan: ${declaredPerms.map((p) => p.split('.').pop()).join(', ') || '—'} (+ CAMERA dari plugin kamera).`
        : `Permission di luar kebutuhan: ${unexpectedPerms.join(', ')}`,
    },
    sec5: IS_PRODUCTION ? { ok: issues.length === 0, note: issues.length === 0 ? `API: ${apiHost()} (HTTPS)` : issues.join(' ') } : null,
    dod4: {
      ok: appId === EXPECTED_APP_ID && version !== '—' && versionCode !== '—',
      note: `ID ${appId} · versi ${version} · build ${versionCode}`,
    },
  };
  const eff = (id: string): CheckStatus => (auto[id] ? (auto[id]!.ok ? 'lulus' : 'gagal') : checks[id]?.status ?? 'belum');

  const secDone = SECURITY_ITEMS.filter((i) => eff(i.id) === 'lulus').length;
  const qaDone = QA_ITEMS.filter((i) => eff(i.id) === 'lulus').length;
  const derived: Record<string, { ok: boolean; note: string }> = {
    dod3: { ok: secDone === SECURITY_ITEMS.length, note: `Security review ${secDone}/${SECURITY_ITEMS.length} butir lulus.` },
    dod5: { ok: qaDone === QA_ITEMS.length, note: `Final QA ${qaDone}/${QA_ITEMS.length} butir lulus.` },
  };
  const dodStatus = (id: string): CheckStatus => (derived[id] ? (derived[id].ok ? 'lulus' : 'belum') : eff(id));
  const dodDone = DOD_ITEMS.filter((i) => dodStatus(i.id) === 'lulus').length;
  const scDone = SCENARIO_ITEMS.filter((i) => eff(i.id) === 'lulus').length;

  const deviceLine = useMemo(
    () => `${Device.modelName ?? Device.deviceName ?? 'perangkat tidak dikenal'} · ${Device.osName ?? '?'} ${Device.osVersion ?? ''}`.trim(),
    []
  );

  const report = () => {
    const stat = (id: string, text: string, rec?: CheckRecord) => {
      const st = auto[id] ? (auto[id]!.ok ? 'LULUS (otomatis)' : 'GAGAL (otomatis)') : STATUS_LABEL[rec?.status ?? 'belum'].toUpperCase();
      const note = auto[id]?.note ?? rec?.evidence;
      return `- [${st}] ${text}${note ? `\n    bukti: ${note}` : ''}`;
    };
    const lines = [
      'LAPORAN KESIAPAN RILIS — RoomCheck',
      `Tanggal      : ${new Date().toLocaleString('id-ID')}`,
      `Penguji      : ${profile.name}`,
      `Perangkat    : ${deviceLine} · layar ${Math.round(layout.width)}×${Math.round(layout.height)} (${layout.isLandscape ? 'landscape' : 'portrait'})`,
      `Binary       : ${inExpoGo ? 'Expo Go (BUKAN build production)' : 'Standalone / development build'}`,
      `Environment  : ${APP_ENV} · debug ${DEBUG_MODE ? 'AKTIF' : 'nonaktif'} · API ${apiHost()}`,
      `Identitas    : ${appId} · versi ${version} · build ${versionCode}`,
      '',
      `SECURITY REVIEW (${secDone}/${SECURITY_ITEMS.length})`,
      ...SECURITY_ITEMS.map((i) => stat(i.id, i.text, checks[i.id])),
      '',
      `SKENARIO UJI (${scDone}/${SCENARIO_ITEMS.length})`,
      ...SCENARIO_ITEMS.map((i) => stat(i.id, i.text, checks[i.id])),
      '',
      `FINAL QA (${qaDone}/${QA_ITEMS.length})`,
      ...QA_ITEMS.map((i) => stat(i.id, i.text, checks[i.id])),
      '',
      `DEFINITION OF DONE (${dodDone}/${DOD_ITEMS.length})`,
      ...DOD_ITEMS.map((i) => (derived[i.id] ? `- [${derived[i.id].ok ? 'LULUS (turunan)' : 'BELUM (turunan)'}] ${i.text}\n    ${derived[i.id].note}` : stat(i.id, i.text, checks[i.id]))),
      '',
      `BUG DITEMUKAN (${bugs.length})`,
      ...(bugs.length ? bugs.map((b) => `- [${b.severity}] ${b.text} (${b.at})`) : ['- tidak ada yang dicatat']),
    ];
    Share.share({ title: 'Laporan Kesiapan Rilis RoomCheck', message: lines.join('\n') }).catch(() => {});
  };

  const submitBug = () => {
    if (bugText.trim().length < 3) return Alert.alert('Belum lengkap', 'Tulis deskripsi bug terlebih dahulu.');
    addBug({ id: String(Date.now()), text: bugText.trim(), severity: bugSev, at: new Date().toLocaleString('id-ID') });
    setBugText('');
  };

  const confirmReset = () =>
    Alert.alert('Hapus catatan QA?', 'Status, bukti, dan daftar bug akan dihapus.', [
      { text: 'Batal', style: 'cancel' },
      { text: 'Hapus', style: 'destructive', onPress: clearRelease },
    ]);

  const list = (items: (CheckItem & { hint?: string })[], derivedMap?: Record<string, { ok: boolean; note: string }>) =>
    items.map((i) => (
      <CheckCard key={i.id} item={i} rec={checks[i.id]} auto={auto[i.id] ?? null} derived={derivedMap?.[i.id]} onChange={(r) => setCheck(i.id, r)} />
    ));

  return (
    <ScrollView contentContainerStyle={[s.page, { paddingBottom: 32 + insets.bottom }]} keyboardShouldPersistTaps="handled">
      {crash && <Bomb />}
      <Btn label="Kembali ke Pengaturan" outline onPress={onBack} />
      <Text style={[s.h1, { marginTop: 16 }]} accessibilityRole="header">Kesiapan Rilis</Text>
      <Text style={s.p}>Sprint 12 — release candidate RoomCheck. Isi status berdasarkan pengujian nyata, lengkap dengan bukti.</Text>

      {inExpoGo && (
        <View style={[s.card, { backgroundColor: T('#FEF3C7'), borderColor: T('#FCD34D'), marginTop: 12 }]}>
          <Text style={{ color: T('#92400E'), fontWeight: '700' }}>Anda memakai Expo Go</Text>
          <Text style={{ color: T('#92400E'), fontSize: 13 }}>Skenario "Release build test" hanya sah bila dijalankan pada APK production hasil EAS Build.</Text>
        </View>
      )}

      {/* ---- Identitas & konfigurasi ---- */}
      <Text style={s.h2} accessibilityRole="header">Identitas & konfigurasi aktif</Text>
      <View style={s.card}>
        <Row label="Nama aplikasi" value={cfg?.name ?? '—'} />
        <Row label="Application ID" value={appId} bad={appId !== EXPECTED_APP_ID} />
        <Row label="Versi · build" value={`${version} · ${versionCode} (iOS ${buildNumber})`} />
        <Row label="Environment" value={APP_ENV} />
        <Row label="Debug mode" value={DEBUG_MODE ? 'AKTIF' : 'nonaktif'} bad={IS_PRODUCTION && DEBUG_MODE} />
        <Row label="API host" value={apiHost()} bad={issues.length > 0} />
        <Row label="Binary" value={inExpoGo ? 'Expo Go' : 'Standalone / dev build'} />
        {issues.map((x) => <Text key={x} style={{ color: T('#B91C1C'), fontSize: 12, marginTop: 4 }}>⚠ {x}</Text>)}
      </View>
      <View style={s.card}>
        <Text style={s.bold}>Perangkat & layar</Text>
        <Row label="Perangkat" value={deviceLine} />
        <Row label="Ukuran layar" value={`${Math.round(layout.width)} × ${Math.round(layout.height)} dp · ${layout.isLandscape ? 'landscape' : 'portrait'}`} />
        <Row label="Kelas layar" value={layout.isTablet ? 'Tablet / layar lebar' : 'Smartphone'} />
        <Row label="Skala font" value={String(layout.fontScale)} />
        <Row label="Safe area (atas/bawah)" value={`${Math.round(insets.top)} / ${Math.round(insets.bottom)} dp`} />
      </View>
      <View style={s.card}>
        <Text style={s.bold}>Permission yang dideklarasikan</Text>
        {Object.entries(ALLOWED_PERMISSIONS).map(([p, why]) => (
          <Text key={p} style={[s.p, { fontSize: 13, marginTop: 4 }]}>• {p.split('.').pop()} — {why}</Text>
        ))}
        <Text style={{ color: C.muted, fontSize: 12, marginTop: 6 }}>Audit lengkap: jalankan npm run audit:release di terminal.</Text>
      </View>

      {/* ---- Error handling ---- */}
      <Text style={s.h2} accessibilityRole="header">Uji error handling</Text>
      <View style={s.card}>
        {IS_PRODUCTION ? (
          <>
            <Text style={s.bold}>Demo pada build production</Text>
            <Text style={s.p}>Aktifkan mode pesawat, buka tab Kamar lalu tarik untuk memuat ulang → muncul "Koneksi bermasalah. Periksa jaringan lalu coba lagi." Matikan mode pesawat dan tekan "Coba Lagi" untuk pemulihan.</Text>
          </>
        ) : (
          <>
            <Text style={s.p}>Pilih skenario; aplikasi pindah ke tab Kamar dan menampilkan state error beserta tombol pemulihan.</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 8 }}>
              <Chip label="Network timeout" active={false} onPress={() => onSimulate('timeout')} />
              <Chip label="Offline" active={false} onPress={() => onSimulate('offline')} />
              <Chip label="API failure" active={false} onPress={() => onSimulate('500')} />
              <Chip label="Invalid response" active={false} onPress={() => onSimulate('invalid')} />
            </View>
            <Btn label="Simulasikan unexpected state" outline onPress={() => setCrash(true)} hint="Memicu error render untuk menguji ErrorBoundary" />
            <Text style={{ color: C.muted, fontSize: 12, marginTop: 6 }}>Kembali ke normal: pilih "Live API (Normal)" pada panel simulasi di atas layar.</Text>
          </>
        )}
      </View>

      {/* ---- Security review ---- */}
      <View style={[s.row, { marginTop: 24 }]}>
        <Text style={[s.h2, { marginTop: 0, marginBottom: 0 }]} accessibilityRole="header">Security review</Text>
        <Badge label={`${secDone} / ${SECURITY_ITEMS.length}`} bg={T(secDone === 6 ? '#DCFCE7' : '#FEF3C7')} fg={T(secDone === 6 ? '#166534' : '#92400E')} />
      </View>
      <Progress done={secDone} total={SECURITY_ITEMS.length} />
      <View style={{ height: 10 }} />
      {list(SECURITY_ITEMS)}

      {/* ---- Skenario uji ---- */}
      <View style={[s.row, { marginTop: 24 }]}>
        <Text style={[s.h2, { marginTop: 0, marginBottom: 0 }]} accessibilityRole="header">Skenario pengujian</Text>
        <Badge label={`${scDone} / ${SCENARIO_ITEMS.length}`} bg={T(scDone === 4 ? '#DCFCE7' : '#FEF3C7')} fg={T(scDone === 4 ? '#166534' : '#92400E')} />
      </View>
      <View style={{ height: 10 }} />
      {list(SCENARIO_ITEMS)}

      {/* ---- Final QA ---- */}
      <View style={[s.row, { marginTop: 24 }]}>
        <Text style={[s.h2, { marginTop: 0, marginBottom: 0 }]} accessibilityRole="header">Final QA</Text>
        <Badge label={`${qaDone} / ${QA_ITEMS.length}`} bg={T(qaDone === 8 ? '#DCFCE7' : '#FEF3C7')} fg={T(qaDone === 8 ? '#166534' : '#92400E')} />
      </View>
      <Progress done={qaDone} total={QA_ITEMS.length} />
      <View style={{ height: 10 }} />
      {list(QA_ITEMS)}

      {/* ---- Bug log ---- */}
      <Text style={s.h2} accessibilityRole="header">Bug yang ditemukan</Text>
      <View style={s.card}>
        <TextInput style={s.input} value={bugText} onChangeText={setBugText} placeholder="Deskripsi bug (langkah & hasil)" accessibilityLabel="Deskripsi bug" multiline />
        <View style={{ flexDirection: 'row', marginTop: 8 }}>
          {(['Kritis', 'Sedang', 'Ringan'] as BugSeverity[]).map((x) => <Chip key={x} label={x} active={bugSev === x} onPress={() => setBugSev(x)} />)}
        </View>
        <Btn label="Catat Bug" outline onPress={submitBug} />
      </View>
      {bugs.map((b) => (
        <View key={b.id} style={s.card}>
          <View style={s.row}>
            <Badge label={b.severity} bg={T(b.severity === 'Kritis' ? '#FEE2E2' : b.severity === 'Sedang' ? '#FEF3C7' : '#DCFCE7')} fg={T(b.severity === 'Kritis' ? '#991B1B' : b.severity === 'Sedang' ? '#92400E' : '#166534')} />
            <Text onPress={() => removeBug(b.id)} accessibilityRole="button" style={{ color: T('#B91C1C'), fontWeight: '700', padding: 8 }}>Hapus</Text>
          </View>
          <Text style={[s.p, { marginTop: 4 }]}>{b.text}</Text>
          <Text style={{ color: C.muted, fontSize: 11 }}>{b.at}</Text>
        </View>
      ))}
      {bugs.length === 0 && <Text style={[s.p, { fontSize: 13 }]}>Belum ada bug yang dicatat.</Text>}

      {/* ---- Definition of Done ---- */}
      <View style={[s.row, { marginTop: 24 }]}>
        <Text style={[s.h2, { marginTop: 0, marginBottom: 0 }]} accessibilityRole="header">Definition of Done · Sprint 12</Text>
        <Badge label={`${dodDone} / ${DOD_ITEMS.length}`} bg={T(dodDone === 8 ? '#DCFCE7' : '#FEF3C7')} fg={T(dodDone === 8 ? '#166534' : '#92400E')} />
      </View>
      <Progress done={dodDone} total={DOD_ITEMS.length} />
      <View style={{ height: 10 }} />
      {list(DOD_ITEMS, derived)}
      {dodDone === DOD_ITEMS.length && (
        <View style={[s.card, { backgroundColor: T('#DCFCE7'), borderColor: T('#86EFAC') }]}>
          <Text style={{ color: T('#166534'), fontWeight: '800', fontSize: 16 }}>🚀 Release Candidate siap</Text>
          <Text style={{ color: T('#166534'), fontSize: 13 }}>Seluruh kriteria Sprint 12 terpenuhi.</Text>
        </View>
      )}

      <Btn label="Bagikan Laporan Pengujian" onPress={report} hint="Membagikan ringkasan status, bukti, dan bug sebagai teks" />
      <Btn label="Hapus catatan QA" outline onPress={confirmReset} />
    </ScrollView>
  );
}
