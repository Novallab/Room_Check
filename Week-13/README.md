# RoomCheck - Week 13: Sprint 11 (Performance Optimization & Memory Management)

Melanjutkan Week 12 (yang sudah memuat Week 11), RoomCheck kini bisa **diukur performanya**, **dioptimalkan render-nya**, dan **bebas dari resource yang bocor** — sesuai tiga deliverable di `week13.html`.

## Tiga deliverable → fitur
| Task | Perintah di materi | Yang dikerjakan |
|---|---|---|
| **01 Monitor performance** | Ukur FPS, CPU, RAM, catat baseline | Tab **📈 Performa → 1 Monitor**: FPS (JS), lag event-loop, JS heap, startup time (live). CPU & RAM native diukur dengan `npm run perf:cpu` / `perf:mem`, angkanya dicatat di tab **Hasil & Demo**. Baseline tersimpan (AsyncStorage). |
| **02 Optimize rendering** | Identifikasi komponen lambat, kurangi re-render | Tab **2 Rendering**: dua dashboard identik (sebelum/sesudah). `<Profiler>` + penghitung render mengidentifikasi biang lambatnya; hasil diukur 6 detik dan dibandingkan. Teknik: `React.memo`, `useMemo`, `useCallback`, component separation, `FlatList`, pagination. |
| **03 Prevent memory leak** | Bersihkan resource, verifikasi memori | Tab **3 Memory**: widget bocor vs dibersihkan, hitungan timer/listener/request aktif. Di kode asli: request kamar kini bisa dibatalkan (`AbortController`). |

Demo checklist 7 kriteria (slide 10) ada di **Hasil & Demo** dan terisi otomatis.

## Optimasi yang diterapkan di aplikasi nyata
| Lokasi | Masalah (sebelum) | Perbaikan (sesudah) |
|---|---|---|
| `SensorDashboardScreen` | 3 hook sensor di layar induk → seluruh layar render ±30×/detik | Tiap sensor jadi komponen sendiri (`AccelCard`, `GyroCard`, `MagCard`) + `React.memo` |
| `RoomsScreen` | `ScrollView` + `map`, filter dihitung tiap render | `FlatList`, `RoomItem` memo, `useMemo` filter, `useCallback` renderItem |
| `HistoryScreen` | Seluruh riwayat dirender sekaligus | `FlatList` + **pagination** 10 item + tombol "Muat lebih banyak" |
| `ReportsScreen` | Mengetik di form merender semua laporan | `FlatList` + `ReportItem` memo |
| `HomeScreen` | `filter` diulang 8× per render | `useMemo` jumlah per status + `React.memo` |
| `App.tsx` | Handler baru tiap render | `useCallback` (`retryRooms`, `scanQr`, `addOneReport`) |
| `App.loadRooms` + `roomService` | Request tidak bisa dibatalkan; response basi bisa menimpa data baru | `AbortController`, batalkan request lama, cleanup saat unmount, timer simulasi ikut dibersihkan |

## Cara menjalankan
```bash
cd Week-13
npm install
npm run api          # terminal 1  (server data)
npx expo start       # terminal 2  (aplikasi)
```
Atur IP laptop di `src/config.ts`. Buka tab **📈 Performa**.

### Perintah pengukuran (Android + kabel USB, adb)
```bash
npm run perf:devices        # cek perangkat terdeteksi
npm run perf:gfx:reset      # reset statistik frame sebelum uji
npm run perf:mem            # RAM (PSS) aplikasi
npm run perf:cpu            # CPU aplikasi
npm run perf:gfx            # total frame & janky frames
# Development build (bukan Expo Go):
npm run perf:mem -- --pkg com.roomcheck.week13
```
Syarat: USB debugging aktif dan Android platform-tools (`adb`) ada di PATH. Paket Expo Go = `host.exp.exponent`.

Alat lain: Perf Monitor (goyang HP → *Show Perf Monitor*), React Native DevTools (tekan `j` di terminal Metro → tab Profiler).

## Skenario demo
1. Jalankan aplikasi → **Performa → 1 Monitor**: tunjukkan FPS/lag/heap/startup live.
2. **2 Rendering** → mode *Sebelum optimasi* → **Jalankan uji**. Saat berjalan, jalankan `npm run perf:cpu` dan `npm run perf:mem` di terminal; catat angkanya.
3. Ganti ke *Sesudah optimasi* → **Jalankan uji** (jalankan lagi perintah CPU/RAM).
4. **Hasil & Demo**: tabel sebelum/sesudah (FPS, lag, jumlah render, commit React, waktu render). Isi CPU/RAM hasil terminal.
5. **3 Memory**: *Buka & tutup widget BOCOR 10×* → timer/listener bertambah. *DIBERSIHKAN 10×* → tidak bertambah. *Hentikan semua resource bocor* → kembali 0.
6. Pastikan checklist 7/7.

## Catatan pengukuran (jujur)
- **FPS di aplikasi = FPS thread JavaScript.** FPS UI native lihat Perf Monitor atau `perf:gfx`.
- **CPU & RAM proses tidak bisa dibaca dari JS**, karena itu diambil lewat adb/Profiler dan diinput manual.
- **JS heap** hanya tampil jika runtime menyediakannya; jika tidak, tampil "n/a".
- Expo Go menjalankan mode development (lebih lambat dari rilis). Bandingkan sebelum/sesudah pada perangkat dan mode yang sama; angka mutlak akan berbeda dari contoh di slide.
- `<Profiler>` hanya aktif pada build development/profiling.
- Aplikasi ini tidak memiliki gambar, jadi teknik *image resizing* (1920×1080 → 720×405) tidak diterapkan; pagination, lazy rendering (`FlatList`), dan windowing dari slide data & image sudah diterapkan pada daftar.
