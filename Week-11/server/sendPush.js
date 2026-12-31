#!/usr/bin/env node
/**
 * Backend sederhana: kirim Push Notification ke semua perangkat terdaftar (koleksi "devices" di db.json
 * / json-server) lewat Expo Push Service.   Alur: Application Server → Expo Push Service → Perangkat.
 *
 * Contoh:
 *   npm run push
 *   npm run push -- --title "Pengumuman Baru" --body "Jadwal pembersihan diperbarui." --screen announcement --id 101
 *   npm run push -- --screen room --id 5 --title "Kamar B02 rusak" --body "AC perlu diperbaiki"
 *   npm run push -- --api http://192.168.1.29:3000
 *
 * Membutuhkan Node.js 18+ (fetch bawaan) dan json-server (npm run api) yang sedang berjalan.
 */
const args = process.argv.slice(2);
const get = (name, def) => {
  const i = args.indexOf(`--${name}`);
  return i !== -1 && args[i + 1] ? args[i + 1] : def;
};

const API = (get('api', process.env.API_URL || 'http://localhost:3000')).replace(/\/+$/, '');
const title = get('title', 'Pengumuman Baru');
const body = get('body', 'Jadwal pembersihan kamar telah diperbarui.');
const screen = get('screen', 'announcement');
const id = get('id', '101');
const channelId = get('channel', 'pengumuman');

const EXPO_URL = 'https://exp.host/--/api/v2/push/send';
const isExpoToken = (t) => /^Expo(nent)?PushToken\[.+\]$/.test(t);

async function main() {
  const res = await fetch(`${API}/devices`);
  if (!res.ok) throw new Error(`Gagal membaca /devices (status ${res.status}). Pastikan "npm run api" berjalan.`);
  const devices = await res.json();
  const tokens = [...new Set(devices.map((d) => d.token).filter(isExpoToken))];

  if (!tokens.length) {
    console.log('Belum ada perangkat terdaftar. Buka tab Notifikasi di aplikasi lalu tekan "Aktifkan Notifikasi & Daftarkan".');
    return;
  }

  const data = { screen, ...(screen === 'announcement' || screen === 'room' ? { id } : {}) };
  const messages = tokens.map((to) => ({ to, title, body, data, sound: 'default', channelId, priority: 'high' }));
  console.log(`Mengirim ke ${tokens.length} perangkat…\nPayload:`, JSON.stringify({ title, body, data }, null, 2));

  // Expo menerima maksimal 100 pesan per request
  for (let i = 0; i < messages.length; i += 100) {
    const chunk = messages.slice(i, i + 100);
    const r = await fetch(EXPO_URL, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify(chunk),
    });
    const json = await r.json();
    (json.data || []).forEach((ticket, idx) => {
      const tk = chunk[idx].to;
      if (ticket.status === 'ok') console.log(`✔ ${tk}  (ticket ${ticket.id})`);
      else console.log(`✘ ${tk}  → ${ticket.message || 'error'}${ticket.details?.error ? ` [${ticket.details.error}]` : ''}`);
    });
    if (json.errors) console.log('Error dari Expo:', JSON.stringify(json.errors));
  }
}

main().catch((e) => { console.error(e.message); process.exit(1); });
