#!/usr/bin/env node
/**
 * Audit keamanan & kesiapan rilis (Sprint 12) — 6 butir checklist materi:
 *   1. Tidak ada API secret / private key di source code
 *   2. Debug mode dinonaktifkan pada production
 *   3. Permission hanya sesuai kebutuhan fitur
 *   4. Log tidak menampilkan token / data sensitif
 *   5. API production menggunakan HTTPS
 *   6. Konfigurasi dan akses diperiksa sebelum build
 *
 *   npm run audit:release                       → audit statis
 *   npm run audit:release -- --manifest <path>  → sekaligus periksa AndroidManifest.xml hasil `expo prebuild`
 *   npm run audit:release -- --strict           → WARN dianggap gagal
 *
 * Exit code 1 bila ada yang GAGAL (cocok dipakai sebagai gerbang sebelum `eas build`).
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const STRICT = args.includes('--strict');
const mi = args.indexOf('--manifest');
const MANIFEST = mi !== -1 ? args[mi + 1] : null;

const exists = (p) => fs.existsSync(path.join(ROOT, p));
const read = (p) => (exists(p) ? fs.readFileSync(path.join(ROOT, p), 'utf8') : null);
const json = (p) => { try { return JSON.parse(read(p)); } catch { return null; } };

function walk(dir, exts, out = []) {
  const abs = path.join(ROOT, dir);
  if (!fs.existsSync(abs)) return out;
  for (const e of fs.readdirSync(abs, { withFileTypes: true })) {
    const rel = path.join(dir, e.name);
    if (e.isDirectory()) { if (!['node_modules', '.expo', 'android', 'ios', 'dist', '.git'].includes(e.name)) walk(rel, exts, out); }
    else if (exts.some((x) => e.name.endsWith(x))) out.push(rel);
  }
  return out;
}

function parseEnv(text) {
  const env = {};
  (text || '').split(/\r?\n/).forEach((l) => {
    const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*(?:#.*)?$/);
    if (m) env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  });
  return env;
}

const results = [];
const add = (id, title, level, notes) => results.push({ id, title, level, notes });

const sourceFiles = ['App.tsx', 'index.ts', ...walk('src', ['.ts', '.tsx', '.js']), ...walk('server', ['.js']), ...walk('scripts', ['.js'])]
  .filter((f) => exists(f) && !f.endsWith('security-audit.js'));
const configFiles = ['app.json', 'app.config.js', 'eas.json', '.env.development', '.env.production', '.env.example'].filter(exists);

// ---------------------------------------------------------------- 1. Secrets
{
  const notes = [];
  const SPECIFIC = [
    [/-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/, 'private key'],
    [/AIza[0-9A-Za-z_-]{35}/, 'Google API key'],
    [/AKIA[0-9A-Z]{16}/, 'AWS access key'],
    [/sk_live_[0-9a-zA-Z]{16,}/, 'Stripe live secret'],
    [/gh[pousr]_[A-Za-z0-9]{30,}/, 'GitHub token'],
    [/xox[baprs]-[A-Za-z0-9-]{10,}/, 'Slack token'],
  ];
  const GENERIC = /(api[_-]?key|secret|passw(?:or)?d|private[_-]?key|access[_-]?token|auth[_-]?token)\s*[:=]\s*['"]([^'"\s]{12,})['"]/i;
  const PLACEHOLDER = /(GANTI|example|xxx|your[_-]|changeme|placeholder|\*\*\*)/i;
  for (const f of [...sourceFiles, ...configFiles]) {
    const lines = (read(f) || '').split(/\r?\n/);
    lines.forEach((line, i) => {
      for (const [re, name] of SPECIFIC) if (re.test(line)) notes.push(`${f}:${i + 1} → ${name}`);
      const g = line.match(GENERIC);
      if (g && !PLACEHOLDER.test(g[2])) notes.push(`${f}:${i + 1} → nilai mirip secret pada "${g[1]}"`);
      const pub = line.match(/EXPO_PUBLIC_([A-Z0-9_]*(?:SECRET|PRIVATE|PASSWORD|TOKEN|KEY)[A-Z0-9_]*)/);
      if (pub && !/_PUBLIC_?KEY/.test(line)) notes.push(`${f}:${i + 1} → EXPO_PUBLIC_${pub[1]} terbundel ke aplikasi (bukan tempat secret)`);
    });
  }
  const dbtok = (read('db.json') || '').match(/ExponentPushToken\[[^\]]+\]/g);
  const info = [`${sourceFiles.length} file source + ${configFiles.length} file konfigurasi dipindai`];
  if (dbtok) info.push(`db.json berisi ${dbtok.length} push token perangkat (data uji lokal) — kosongkan "devices" sebelum dibagikan.`);
  add('sec1', 'Tidak ada API secret atau private key di source code', notes.length ? 'FAIL' : dbtok ? 'WARN' : 'PASS', notes.length ? notes : info);
}

// ---------------------------------------------------------------- 2. Debug mode
{
  const notes = []; let level = 'PASS';
  const env = parseEnv(read('.env.production'));
  const eas = json('eas.json');
  const prod = eas?.build?.production?.env ?? {};
  if (env.APP_ENV !== 'production') { level = 'FAIL'; notes.push('.env.production: APP_ENV harus "production"'); }
  if (String(env.DEBUG_MODE).toLowerCase() !== 'false') { level = 'FAIL'; notes.push('.env.production: DEBUG_MODE harus "false"'); }
  if (prod.APP_ENV !== 'production') { level = 'FAIL'; notes.push('eas.json → build.production.env.APP_ENV harus "production"'); }
  if (String(prod.DEBUG_MODE).toLowerCase() !== 'false') { level = 'FAIL'; notes.push('eas.json → build.production.env.DEBUG_MODE harus "false"'); }
  if (!/debugMode\s*=\s*!isProduction/.test(read('app.config.js') || '')) { level = 'FAIL'; notes.push('app.config.js: debug harus dipaksa mati pada production (debugMode = !isProduction && …)'); }
  if (!/DEBUG_MODE\s*=\s*!IS_PRODUCTION/.test(read('src/env.ts') || '')) { level = 'FAIL'; notes.push('src/env.ts: DEBUG_MODE harus bergantung pada !IS_PRODUCTION'); }
  if (!notes.length) notes.push('APP_ENV=production, DEBUG_MODE=false (env file + eas.json), debug dipaksa mati di app.config.js & env.ts');
  add('sec2', 'Debug mode dinonaktifkan pada production', level, notes);
}

// ---------------------------------------------------------------- 3. Permission
{
  const ALLOWED = {
    'android.permission.INTERNET': 'ambil data dari server',
    'android.permission.POST_NOTIFICATIONS': 'notifikasi',
    'android.permission.VIBRATE': 'getar notifikasi (plugin notifikasi)',
    'android.permission.CAMERA': 'foto bukti inspeksi',
  };
  const app = json('app.json')?.expo ?? {};
  const declared = app.android?.permissions ?? [];
  const blocked = app.android?.blockedPermissions ?? [];
  const notes = []; let level = 'PASS';
  const extra = declared.filter((p) => !(p in ALLOWED));
  if (extra.length) { level = 'FAIL'; extra.forEach((p) => notes.push(`Permission tidak dibutuhkan fitur mana pun: ${p}`)); }
  const missing = ['android.permission.CAMERA', 'android.permission.POST_NOTIFICATIONS'].filter((p) => !declared.includes(p));
  if (missing.length) { level = 'FAIL'; missing.forEach((p) => notes.push(`Dibutuhkan fitur tetapi belum dideklarasikan: ${p}`)); }
  if (!blocked.includes('android.permission.RECORD_AUDIO')) { level = level === 'FAIL' ? 'FAIL' : 'WARN'; notes.push('RECORD_AUDIO belum diblokir (plugin pihak ketiga dapat menambahkannya)'); }
  const picker = (app.plugins || []).find((p) => Array.isArray(p) && p[0] === 'expo-image-picker');
  if (picker && picker[1]?.photosPermission !== false) { level = level === 'FAIL' ? 'FAIL' : 'WARN'; notes.push('Akses galeri penuh diminta; galeri cukup memakai pemilih sistem (photosPermission:false)'); }
  if (MANIFEST) {
    try {
      const xml = fs.readFileSync(path.resolve(MANIFEST), 'utf8');
      const active = [...xml.matchAll(/<uses-permission\s+android:name="([^"]+)"(?![^>]*tools:node="remove")/g)].map((m) => m[1]);
      const bad = active.filter((p) => !(p in ALLOWED));
      if (bad.length) { level = 'FAIL'; bad.forEach((p) => notes.push(`AndroidManifest memuat permission di luar kebutuhan: ${p}`)); }
      notes.push(`Manifest aktual (${MANIFEST}): ${active.map((p) => p.split('.').pop()).join(', ')}`);
      if (/usesCleartextTraffic="true"/.test(xml)) { level = 'FAIL'; notes.push('AndroidManifest: usesCleartextTraffic="true" pada build ini'); }
    } catch (e) { level = 'FAIL'; notes.push(`Tidak bisa membaca manifest: ${e.message}`); }
  } else {
    notes.push('Tip: jalankan "npx expo prebuild --platform android --no-install" lalu audit dengan --manifest android/app/src/main/AndroidManifest.xml');
  }
  notes.unshift(`Dideklarasikan: ${declared.map((p) => p.split('.').pop()).join(', ') || '—'} · diblokir: ${blocked.length}`);
  add('sec3', 'Permission hanya diberikan sesuai kebutuhan fitur', level, notes);
}

// ---------------------------------------------------------------- 4. Logging
{
  const notes = []; let level = 'PASS';
  const SENSITIVE_ARG = /\b(token|password|passwd|secret|authorization|pushToken|apiKey)\b/i;
  for (const f of sourceFiles.filter((x) => /^(App\.tsx|src[\\/])/.test(x))) {
    if (/logger\.ts$/.test(f)) continue;
    (read(f) || '').split(/\r?\n/).forEach((line, i) => {
      if (/\bconsole\.(log|info|debug|warn|error)\b/.test(line)) { level = 'FAIL'; notes.push(`${f}:${i + 1} → console.* langsung; gunakan src/logger.ts`); }
      const m = line.match(/\b(?:applog|log)\.(?:debug|info|warn|error)\((.*)\)/);
      if (m) {
        const noStrings = m[1].replace(/'[^']*'|"[^"]*"|`[^`]*`/g, '');
        if (SENSITIVE_ARG.test(noStrings)) { level = 'FAIL'; notes.push(`${f}:${i + 1} → log memuat variabel sensitif`); }
      }
    });
  }
  const lg = read('src/logger.ts') || '';
  if (!/sanitize/.test(lg) || !/ExponentPushToken/.test(lg) || !/DEBUG_MODE/.test(lg)) { level = 'FAIL'; notes.push('src/logger.ts: sanitasi token / pembatas DEBUG_MODE tidak lengkap'); }
  if (!notes.length) notes.push('Tidak ada console.* di kode aplikasi; logger menyamarkan token & hanya mencatat debug saat DEBUG_MODE');
  add('sec4', 'Log tidak menampilkan token atau data sensitif', level, notes);
}

// ---------------------------------------------------------------- 5. HTTPS
{
  const notes = []; let level = 'PASS';
  const env = parseEnv(read('.env.production'));
  const prodEas = json('eas.json')?.build?.production?.env ?? {};
  for (const [src, url] of [['.env.production', env.EXPO_PUBLIC_API_URL], ['eas.json (production)', prodEas.EXPO_PUBLIC_API_URL]]) {
    if (!url) { level = 'FAIL'; notes.push(`${src}: EXPO_PUBLIC_API_URL belum diatur`); continue; }
    if (!/^https:\/\//i.test(url)) { level = 'FAIL'; notes.push(`${src}: ${url} bukan HTTPS`); }
    else if (/localhost|127\.0\.0\.1|192\.168\.|\b10\.\d+\.\d+\.\d+/.test(url)) { level = 'FAIL'; notes.push(`${src}: ${url} adalah alamat lokal`); }
    else if (/example\.com/i.test(url)) { if (level !== 'FAIL') level = 'WARN'; notes.push(`${src}: ${url} masih alamat CONTOH — ganti dengan endpoint produksi Anda`); }
    else notes.push(`${src}: ${url}`);
  }
  if (env.EXPO_PUBLIC_API_URL && prodEas.EXPO_PUBLIC_API_URL && env.EXPO_PUBLIC_API_URL !== prodEas.EXPO_PUBLIC_API_URL) {
    if (level !== 'FAIL') level = 'WARN'; notes.push('.env.production dan eas.json memakai URL berbeda');
  }
  if (!/usesCleartextTraffic:\s*!isProduction/.test(read('app.config.js') || '')) { level = 'FAIL'; notes.push('app.config.js: cleartext (HTTP) harus dilarang pada production'); }
  add('sec5', 'API production menggunakan HTTPS', level, notes);
}

// ---------------------------------------------------------------- 6. Konfigurasi
{
  const notes = []; let level = 'PASS';
  const warn = (m) => { if (level === 'PASS') level = 'WARN'; notes.push(m); };
  const fail = (m) => { level = 'FAIL'; notes.push(m); };
  const app = json('app.json')?.expo;
  const eas = json('eas.json');
  if (!app) fail('app.json tidak terbaca');
  else {
    const ID = app.android?.package;
    if (!/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/.test(ID || '')) fail(`Application ID tidak valid: ${ID}`);
    if (ID !== app.ios?.bundleIdentifier) fail(`Application ID Android (${ID}) ≠ Bundle ID iOS (${app.ios?.bundleIdentifier})`);
    if (/example/.test(ID || '')) fail(`Application ID masih contoh: ${ID}`);
    if (!/^\d+\.\d+\.\d+$/.test(app.version || '')) fail(`Versi harus semver x.y.z, bukan "${app.version}"`);
    if (!Number.isInteger(app.android?.versionCode) || app.android.versionCode < 1) fail('android.versionCode harus bilangan bulat ≥ 1');
    if (!app.ios?.buildNumber) fail('ios.buildNumber belum diatur');
    for (const [label, p] of [['icon', app.icon], ['adaptive icon', app.android?.adaptiveIcon?.foregroundImage]]) {
      if (!p || !exists(p.replace(/^\.\//, ''))) fail(`File ${label} tidak ditemukan: ${p}`);
      else {
        const b = fs.readFileSync(path.join(ROOT, p));
        if (b.slice(1, 4).toString() === 'PNG' && (b.readUInt32BE(16) !== 1024 || b.readUInt32BE(20) !== 1024)) warn(`${label} sebaiknya 1024×1024 (saat ini ${b.readUInt32BE(16)}×${b.readUInt32BE(20)})`);
      }
    }
    const splash = (app.plugins || []).find((p) => Array.isArray(p) && p[0] === 'expo-splash-screen');
    if (!splash || !exists((splash[1].image || '').replace(/^\.\//, ''))) fail('Splash screen belum dikonfigurasi / gambar tidak ditemukan');
    if (/GANTI/.test(app.extra?.eas?.projectId || '')) warn('extra.eas.projectId masih placeholder — jalankan "npx eas init" sekali.');
    notes.unshift(`${app.name} · ${ID} · v${app.version} (versionCode ${app.android?.versionCode}, iOS build ${app.ios?.buildNumber})`);
  }
  if (!eas?.build?.production) fail('eas.json: profil "production" tidak ada');
  else if (eas.build.production.android?.buildType !== 'apk') warn('Profil production tidak menghasilkan APK (AAB tidak bisa dipasang langsung)');
  if (!exists('app.config.js')) fail('app.config.js tidak ada (konfigurasi per-environment)');
  if (!/^\.env\*\.local$/m.test(read('.gitignore') || '')) warn('.gitignore belum mengabaikan .env*.local');
  add('sec6', 'Konfigurasi dan akses diperiksa sebelum build', level, notes);
}

// ---------------------------------------------------------------- Laporan
const C = { PASS: '\x1b[32m', WARN: '\x1b[33m', FAIL: '\x1b[31m', R: '\x1b[0m', B: '\x1b[1m', D: '\x1b[2m' };
const ICON = { PASS: '✔ LULUS', WARN: '▲ PERINGATAN', FAIL: '✘ GAGAL' };
console.log(`\n${C.B}AUDIT KESIAPAN RILIS — RoomCheck${C.R}  ${C.D}(${new Date().toLocaleString('id-ID')})${C.R}\n`);
results.forEach((r, i) => {
  console.log(`${C[r.level]}${ICON[r.level]}${C.R}  ${i + 1}. ${r.title}`);
  r.notes.forEach((n) => console.log(`${C.D}      ${n}${C.R}`));
});
const count = (l) => results.filter((r) => r.level === l).length;
const failed = count('FAIL') + (STRICT ? count('WARN') : 0);
console.log(`\n${C.B}Ringkasan:${C.R} ${C.PASS}${count('PASS')} lulus${C.R} · ${C.WARN}${count('WARN')} peringatan${C.R} · ${C.FAIL}${count('FAIL')} gagal${C.R}  (${results.length - count('FAIL') - count('WARN')}/${results.length} bersih)`);
if (count('WARN') && !STRICT) console.log(`${C.D}Peringatan tidak memblokir build; selesaikan sebelum rilis sungguhan (gunakan --strict untuk memblokir).${C.R}`);
console.log('Catat hasil ini sebagai bukti pada Kesiapan Rilis → Security review.\n');
process.exit(failed ? 1 : 0);
