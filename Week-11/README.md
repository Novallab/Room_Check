# RoomCheck - Week 11: Sprint 09 (Push Notification — From Silent App to Connected App)

Melanjutkan Week 7, aplikasi RoomCheck kini bisa **menerima notifikasi dari server** meski aplikasi tidak sedang dibuka, sesuai materi `week11.pdf`.

## Alur Arsitektur (slide 4–5)
```
Application Server (server/sendPush.js)
   ↓
Push Notification Provider (Expo Push Service / FCM)
   ↓
Mobile Device (RoomCheck, terdaftar via push token)
   ↓
Mobile OS (Android / iOS)
   ↓
Notification Delivery → tap → deep link ke halaman
```

## Pemetaan Materi → Fitur di Aplikasi
| Slide | Materi | Implementasi |
|---|---|---|
| 2 | Push vs In-App Notification | Push dari server + **Kotak Masuk** in-app (tab Notifikasi) |
| 5 | Notification Provider | Expo Push Service (`sendPushViaExpo`, `server/sendPush.js`) |
| 6, 11, **Task 01** | Push Token & Register Device | `registerDevice()`: izin → token (`getExpoPushTokenAsync`) → simpan ke `/devices` |
| 7 | Notification Payload | Form title / body / `data.screen` / `data.id` + preview JSON |
| 8 | Notification Permission | `requestPermission()`, status Diizinkan/Ditolak, tombol *Buka Pengaturan* |
| 8 | Android Notification Channel | Channel `pengumuman`, `tugas`, `reminder` (`setupAndroidChannels`) |
| 9 | Foreground / Background / Terminated | `setNotificationHandler` + `useNotifications` (received, response, `getLastNotificationResponseAsync`) |
| 10, **Task 03** | Interaksi tap & Deep Linking | Tap → baca payload → buka **Detail Pengumuman** / Kamar / Laporan / Riwayat / Sensor |
| **Task 02** | Kirim push dari server | `npm run push` (backend) + tombol kirim di app untuk uji |
| 15 | Demo 7 langkah | Lihat "Skenario Demo" di bawah |

## File Baru / Diubah
- `src/notificationService.ts` — permission, channel, token, simpan ke server, kirim, handler
- `src/useNotifications.ts` — listener 3 kondisi app + tap response
- `src/NotificationScreen.tsx` — tab **🔔 Notifikasi** (permission, register, payload, kirim, kotak masuk)
- `src/AnnouncementScreen.tsx` + `src/announcements.ts` — halaman tujuan deep link
- `server/sendPush.js` — backend pengirim notifikasi
- `App.tsx` — tab baru, badge belum dibaca, routing deep link
- `app.json` — plugin `expo-notifications`, izin `POST_NOTIFICATIONS`, `extra.eas.projectId`
- `db.json` — koleksi `devices`

## Cara Menjalankan
```bash
cd Week-11
npm install
# (opsional, jika versi tidak cocok) npx expo install expo-notifications expo-device expo-constants
```
**Penting — syarat push token:**
1. Gunakan **perangkat fisik**.
2. Android (SDK 53+): push remote **tidak jalan di Expo Go** → pakai *development build*:
   ```bash
   npx eas login
   npx eas init                # isi projectId ke app.json → extra.eas.projectId
   npx eas build --profile development --platform android
   npx expo start --dev-client
   ```
   iOS membutuhkan akun Apple Developer untuk push token.
3. Untuk Android, FCM harus dikonfigurasi di Expo (`npx eas credentials` → upload FCM V1 service account key).
4. Tanpa itu, tombol **Kirim Notifikasi Lokal** tetap bisa dipakai di Expo Go untuk menguji tap & deep link.

Terminal 1 `npm run api` · Terminal 2 `npx expo start` · Terminal 3 (kirim push) `npm run push`.
Sesuaikan IP laptop di `src/config.ts`.

## Skenario Demo (slide 15)
1. Jalankan aplikasi → buka tab **🔔 Notifikasi**.
2. Tekan **Aktifkan Notifikasi & Daftarkan** → dialog izin muncul (Izinkan).
3. Status berubah **Diizinkan** & **Token tersimpan**; token `ExponentPushToken[...]` tampil.
4. Cek `db.json` → koleksi `devices` berisi token.
5. Kirim: `npm run push -- --screen announcement --id 101` (atau tombol di app).
6. Notifikasi tiba — uji saat app **foreground**, **background**, dan **terminated**.
7. Tap notifikasi → app terbuka langsung di **Detail Pengumuman**.

Contoh payload lain: `--screen room --id 5`, `--screen reports`, `--screen sensor`.
