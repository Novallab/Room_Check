# RoomCheck — Final (Week 11 → Week 14)

Aplikasi inspeksi kamar kos (React Native + Expo SDK 58, TypeScript).
Folder ini adalah **versi final kumulatif**: seluruh fitur Week 11 tetap ada, lalu ditambah Week 12, 13, dan 14.

| Week | Sprint | Materi | Ringkasan hasil di aplikasi |
|---|---|---|---|
| 11 | 09 | Push Notification | Izin, push token, kirim dari server, tap → deep link, kotak masuk |
| 12 | 10 | State Management & App Lifecycle | Global state (Zustand), persistence (AsyncStorage), AppState, **status akun**, **tema Terang/Gelap** |
| 13 | 11 | Performance & Memory | Monitor FPS/lag/heap, optimasi render, anti memory-leak, **optimasi gambar** |
| 14 | 12 | Production Readiness & Release | Responsif, error handling, env produksi, audit keamanan, EAS build, QA & bukti |

---
## 1. Menjalankan (development)
```bash
cd Week-14                 # folder yang di dalamnya LANGSUNG ada package.json
npm install
```
Edit **`.env.development`** → `EXPO_PUBLIC_API_URL=http://<IP-LAPTOP>:3000` (`ipconfig`; HP & laptop satu Wi-Fi).
> Alamat API tidak lagi di `src/config.ts`; sekarang dari environment (lihat §4).

```bash
npm run api                # terminal 1 — server data (json-server)
npx expo start             # terminal 2 — aplikasi (Expo Go SDK 58)
```
Catatan Expo Go (Android): push *remote* tidak didukung sejak SDK 53 → pakai tombol **Kirim Notifikasi Lokal** atau development build.

---
## 2. WEEK 12 — State Management & App Lifecycle
| Perintah materi | Implementasi |
|---|---|
| **Task 01** Global state: data pengguna sama di Home, Profile, Settings | `src/store.ts` (Zustand). Nama, peran, **status akun (Masuk/Keluar)** dibaca Beranda, Profil, Pengaturan. Ubah di Profil → Beranda ikut berubah. |
| **Task 02** Persistence: data pilihan bertahan setelah dibuka kembali | `zustand/persist` + AsyncStorage: profil, akun, pengaturan, **tema**, tab terakhir, riwayat, laporan. Layar "Memulihkan data…" saat hydration; tombol Rehydrate & Hapus. Token tidak disimpan. |
| **Task 03** App lifecycle dengan AppState (subscribe → handle → cleanup) | `src/useAppLifecycle.ts`; monitor di Pengaturan (listener aktif harus 1); refresh data setelah >30 dtk di background; sensor dijeda. |
| Contoh slide: status akun, preferensi tema | `account.loggedIn` (Masuk/Keluar, tanpa token) dan **tema Terang/Gelap** (`src/theme.ts`, tersimpan). |

## 3. WEEK 13 — Performance & Memory
| Perintah materi | Implementasi |
|---|---|
| **Task 01** Monitor FPS, CPU, RAM; catat baseline | Tab **Performa → Monitor** + `npm run perf:cpu / perf:mem / perf:gfx` (adb). |
| **Task 02** Identifikasi komponen lambat & kurangi re-render | `<Profiler>` + penghitung render; dashboard sebelum/sesudah; `React.memo`, `useMemo`, `useCallback`, `FlatList`, pagination. |
| **Task 03** Cegah memory leak (cleanup listener/timer/request) | Lab bocor vs bersih; `AbortController` pada request kamar; foto yang dibatalkan dihapus. |
| Optimasi gambar (resize & kompres) | `src/imageService.ts`: lebar maks **720 px**, JPEG **0.7**, ditampilkan "1,8 MB → 230 KB". |

---
## 4. WEEK 14 — Production Readiness & Release
### 4.1 Responsive UI
`SafeAreaProvider` + `useSafeAreaInsets` (notch/status bar/navigasi), `useLayout()` (lebar/tinggi saat ini), orientasi **portrait & landscape** (`"orientation": "default"`), daftar kamar **2 kolom** pada layar ≥700 dp, ubin status 4 kolom di tablet, lebar konten dibatasi & dipusatkan. Tampilan loading / kosong / sukses / error konsisten.

### 4.2 Error handling (Detect → Classify → Inform → Recover)
| Skenario | Pesan UI (persis materi) | Cara menguji (non-production) |
|---|---|---|
| Network timeout | "Koneksi bermasalah. Periksa jaringan lalu coba lagi." | Panel simulasi → Timeout/Offline, atau Kesiapan Rilis → Network timeout |
| API failure | "Layanan sedang bermasalah. Silakan coba kembali." | Simulasi HTTP 500 |
| Invalid response | "Data belum dapat ditampilkan. Coba muat ulang." | Simulasi Invalid Response (respons divalidasi; item rusak dibuang, semua rusak → error) |
| Unexpected state | "Terjadi kendala. Silakan kembali atau coba lagi." | Kesiapan Rilis → Simulasikan unexpected state (`ErrorBoundary` → tombol *Coba Lagi*) |

Pemulihan: tombol **Coba Lagi** (GET aman diulang). Tanpa stack trace/URL internal ke pengguna.
**Demo di build production** (panel simulasi sengaja tidak ada): aktifkan *mode pesawat* → buka tab Kamar → pesan koneksi muncul → matikan mode pesawat → *Coba Lagi*.

### 4.3 Konfigurasi production vs development
| | Development | Preview (QA) | Production |
|---|---|---|---|
| `APP_ENV` | development | preview | **production** |
| `DEBUG_MODE` | true | true | **false (dipaksa)** |
| `EXPO_PUBLIC_API_URL` | `http://IP:3000` | `http://IP:3000` | **`https://…` (wajib HTTPS)** |
| HTTP polos (cleartext) | boleh | boleh | **dilarang** |
| Nama | RoomCheck (Dev) | RoomCheck (QA) | RoomCheck |
| Alat developer (tab Performa, panel simulasi) | ada | ada | **tidak ada** |

File: `.env.development`, `.env.production`, `.env.example`, `app.config.js`, `eas.json`, `src/env.ts`. Variabel ini **terbundel di aplikasi → jangan taruh secret** (juga di `EXPO_PUBLIC_*`).
**Wajib sebelum build production:** ganti `https://api.roomcheck.example.com` di `.env.production` **dan** `eas.json` (profil `production`) dengan endpoint HTTPS milik Anda (lihat `docs/DEPLOY_API.md`).

### 4.4 Security review (6 butir) — `npm run audit:release`
1. Tanpa API secret/private key di source · 2. Debug nonaktif di production · 3. Permission sesuai kebutuhan · 4. Log tanpa token/data sensitif (`src/logger.ts` menyamarkan) · 5. API production HTTPS · 6. Konfigurasi & identitas diperiksa.
```bash
npm run audit:release                      # audit statis (exit 1 bila ada GAGAL)
npm run audit:strict                       # peringatan dianggap gagal
npx expo prebuild --platform android --no-install
npm run audit:release -- --manifest android/app/src/main/AndroidManifest.xml
```
Permission akhir (diverifikasi dari AndroidManifest hasil prebuild): `CAMERA`, `POST_NOTIFICATIONS`, `INTERNET`, `VIBRATE`. `BODY_SENSORS` & `HIGH_SAMPLING_RATE_SENSORS` **dihapus** (tidak dibutuhkan); `RECORD_AUDIO`, akses storage, `SYSTEM_ALERT_WINDOW` diblokir.

### 4.5 Identitas aplikasi
Nama **RoomCheck** · ID **`com.roomcheck.app`** (Android & iOS) · versi **1.0.0** · `versionCode` **1** · iOS build **1** · ikon, adaptive icon, splash, ikon notifikasi di `assets/`. Naikkan `versionCode`/`buildNumber` untuk setiap rilis baru; **jangan ubah Application ID** setelah dirilis.

### 4.6 Production build (EAS)
```bash
npx eas-cli login
npx eas-cli init                      # sekali; mengisi extra.eas.projectId (otomatis di app.json)
npm run build:android                 # = audit + npx eas-cli build --platform android --profile production  → APK
npm run build:android:aab             # AAB untuk Google Play
npm run build:android:preview         # APK QA (debug aktif, alat developer ada)
```
Unduh APK dari tautan EAS, pasang di HP fisik, **uji APK itu** (bukan Expo Go).
Push remote di APK: konfigurasi FCM — `npx eas-cli credentials`.

### 4.7 Final QA & bukti
Aplikasi → **Profil → Pengaturan → Buka Kesiapan Rilis**: identitas & konfigurasi aktif, security review 6 butir, 4 skenario uji, Final QA 8 butir, catatan bug, Definition of Done 8 butir. Status **Lulus wajib disertai bukti**. Tombol **Bagikan Laporan Pengujian** menghasilkan laporan teks. Template laporan: `docs/QA_REPORT.md`.

### 4.8 Agenda final demo (6 langkah)
1. **Run production app** — buka APK production. 2. **Navigation & UI** — putar layar (landscape), tunjukkan tema, daftar 2 kolom. 3. **Error handling** — mode pesawat → pesan → pulihkan. 4. **Validation result** — Kesiapan Rilis (QA + bukti). 5. **Release configuration** — environment, permission, `npm run audit:release`. 6. **Build artifact** — tunjukkan APK/EAS build & jalankan.

---
## 5. Struktur
```
App.tsx                  root: SafeAreaProvider + ErrorBoundary, routing, deep link
app.json / app.config.js identitas + konfigurasi per environment
eas.json                 profil build: development | preview | production | production-aab
.env.development/.production/.example
src/ env.ts logger.ts layout.ts theme.ts store.ts shared.tsx
     apiError.ts roomService.ts ErrorBoundary.tsx ReleaseScreen.tsx releaseData.ts
     imageService.ts useAppLifecycle.ts useNotifications.ts notificationService.ts
     *Screen.tsx  perf/…
scripts/ security-audit.js perf-adb.js        server/ sendPush.js
docs/    QA_REPORT.md DEPLOY_API.md IKLAN_VIDEO.md
```
