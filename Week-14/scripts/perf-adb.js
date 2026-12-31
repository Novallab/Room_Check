#!/usr/bin/env node
/**
 * Pengukuran CPU / RAM / frame aplikasi di Android lewat adb (Sprint 11, Task 01).
 *
 *   npm run perf:devices          → cek perangkat terhubung
 *   npm run perf:mem              → RAM (PSS) aplikasi
 *   npm run perf:cpu              → CPU aplikasi
 *   npm run perf:gfx              → frame rendered & janky frames
 *   npm run perf:gfx:reset        → reset statistik frame sebelum uji
 *
 * Paket aplikasi: Expo Go = host.exp.exponent (bawaan). Development build = com.roomcheck.week13
 *   npm run perf:mem -- --pkg com.roomcheck.week13
 *
 * Syarat: USB debugging aktif + Android platform-tools (adb) ada di PATH.
 */
const { spawnSync } = require('child_process');

const args = process.argv.slice(2);
const cmd = args[0];
const i = args.indexOf('--pkg');
const PKG = i !== -1 && args[i + 1] ? args[i + 1] : process.env.APP_PKG || 'host.exp.exponent';

function adb(a) {
  const r = spawnSync('adb', a, { encoding: 'utf8' });
  if (r.error) {
    console.error('adb tidak ditemukan. Install Android platform-tools dan tambahkan ke PATH:');
    console.error('https://developer.android.com/tools/releases/platform-tools');
    process.exit(1);
  }
  return `${r.stdout || ''}${r.stderr || ''}`;
}

function notRunning(out) {
  return /no process found|not found|device .* not found|no devices/i.test(out) || out.trim() === '';
}

switch (cmd) {
  case 'devices': {
    console.log(adb(['devices', '-l']));
    break;
  }
  case 'mem': {
    const out = adb(['shell', 'dumpsys', 'meminfo', PKG]);
    if (notRunning(out)) { console.log(`Proses ${PKG} tidak berjalan / perangkat tidak terdeteksi.\n${out}`); break; }
    const m = out.match(/TOTAL PSS:\s*(\d+)/i) || out.match(/^\s*TOTAL\s+(\d+)/im);
    const rss = out.match(/TOTAL RSS:\s*(\d+)/i);
    const lines = out.split(/\r?\n/).filter((l) => /Java Heap|Native Heap|Graphics|TOTAL|App Summary/i.test(l));
    console.log(lines.join('\n'));
    if (m) console.log(`\n>> RAM (PSS) ${PKG} ≈ ${(Number(m[1]) / 1024).toFixed(1)} MB${rss ? `  | RSS ≈ ${(Number(rss[1]) / 1024).toFixed(1)} MB` : ''}`);
    break;
  }
  case 'cpu': {
    // 2 sampel (jeda 1 dtk); sampel kedua mencerminkan beban saat ini
    const out = adb(['shell', 'top', '-b', '-n', '2', '-d', '1']);
    const lines = out.split(/\r?\n/);
    const header = lines.filter((l) => /PID/.test(l)).pop();
    const rows = lines.filter((l) => l.includes(PKG));
    if (!rows.length) { console.log(`Proses ${PKG} tidak ditemukan di top.`); break; }
    if (header) console.log(header);
    console.log(rows.slice(-Math.max(1, Math.floor(rows.length / 2))).join('\n'));
    console.log('\n>> Kolom %CPU: nilai 100 = satu core penuh. Catat angkanya di tab Hasil & Demo.');
    break;
  }
  case 'gfx': {
    const out = adb(['shell', 'dumpsys', 'gfxinfo', PKG]);
    if (notRunning(out)) { console.log(`Proses ${PKG} tidak berjalan / perangkat tidak terdeteksi.\n${out}`); break; }
    console.log(out.split(/\r?\n/).filter((l) => /Total frames|Janky frames|50th|90th|95th|99th|Number (Missed|High|Slow)/i.test(l)).join('\n'));
    break;
  }
  case 'gfx-reset': {
    console.log(adb(['shell', 'dumpsys', 'gfxinfo', PKG, 'reset']) || 'Statistik frame di-reset.');
    break;
  }
  default:
    console.log('Pemakaian: node scripts/perf-adb.js <devices|mem|cpu|gfx|gfx-reset> [--pkg nama.paket]');
}
