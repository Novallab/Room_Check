# RoomCheck - Week 12: Sprint 10 (State Management & App Lifecycle)

Melanjutkan Week 11, RoomCheck kini punya **state yang konsisten antarhalaman**, **data yang bertahan setelah aplikasi ditutup**, dan **merespons perubahan lifecycle**, sesuai materi `week12.html`.

## Pemetaan Materi → Fitur
| Materi (slide) | Implementasi |
|---|---|
| Mengapa state penting (2, 3) | Nama profil diubah di **Profil** → langsung berubah di **Beranda**, **Pengaturan**, dan tercatat di **Riwayat** ("Oleh: …"). |
| Cakupan state: Local / Global / Server (4) | Local: draft form Profil (`useState`). Global: profil & pengaturan (Zustand). Server: daftar kamar (loading/success/error). Ringkasan ada di halaman Profil. |
| Memilih tools (5) | `useState` untuk state lokal; **Zustand** untuk state global lintas halaman (`src/store.ts`). |
| **Task 01** Global State (9) | Satu store dibaca oleh Beranda, Profil, Pengaturan, Riwayat, Laporan. |
| Persistence & Hydration (6), **Task 02** | `zustand/persist` + **AsyncStorage**: profil, pengaturan, tab terakhir, riwayat, laporan. Layar "Memulihkan data tersimpan…" selama hydration; tombol **Rehydrate** & **Hapus data tersimpan** di Pengaturan. |
| App Lifecycle (7) | Monitor di Pengaturan: status ACTIVE / INACTIVE / BACKGROUND + log perubahan. |
| AppState: subscribe → handle → cleanup (8), **Task 03** | `src/useAppLifecycle.ts`: `AppState.addEventListener('change')`, `subscription.remove()` saat cleanup, penghitung listener aktif (harus 1). Respons: segarkan data kamar bila kembali dari background > 30 dtk (dapat dimatikan), sensor dijeda saat tidak aktif. |

## Yang tersimpan vs tidak
- Disimpan (AsyncStorage): profil, pengaturan, tab terakhir, riwayat inspeksi, laporan.
- **Tidak** disimpan: token login (tetap di `SecureStore`), push token, data kamar (server state), draft form.

## File Baru / Diubah
- `src/store.ts` — store global + persist + `useHydrated`
- `src/useAppLifecycle.ts` — hook AppState
- `src/ProfileScreen.tsx`, `src/SettingsScreen.tsx` — halaman baru (tab **👤 Profil**)
- `App.tsx` — hydration gate, restore tab terakhir, lifecycle, tab bar bisa di-scroll
- `src/HomeScreen.tsx` (sapaan dari store), `src/HistoryScreen.tsx` (kolom "Oleh"), `src/ChecklistScreen.tsx` (jenis inspeksi default dari pengaturan)
- `src/useSensors.ts`, `src/SensorDashboardScreen.tsx` — sensor dijeda saat app tidak aktif
- `package.json` — + `zustand`, `@react-native-async-storage/async-storage`

## Cara Menjalankan
```bash
cd Week-12
npm install
npm run api         # terminal 1
npx expo start      # terminal 2
```
Fitur Push Notification (Week 11) tetap ada; syarat development build tidak berubah.

## Skenario Demo (checklist slide 10)
1. Jalankan aplikasi.
2. **Profil** → ubah nama (mis. "Budi Santoso") → Simpan → buka **Beranda**: sapaan berubah. Buka **Profil → Pengaturan**: nama sama.
3. Lakukan satu inspeksi → **Riwayat** menampilkan "Oleh: Budi Santoso".
4. Ubah **Jenis inspeksi default** menjadi Check-out di Pengaturan.
5. **Tutup paksa aplikasi lalu buka lagi** → nama, pengaturan, riwayat, dan tab terakhir pulih.
6. Tekan Home (background) ≥ 30 detik, lalu kembali → muncul banner "data kamar disegarkan".
7. **Pengaturan → Monitor App Lifecycle**: lihat log `active → background → active` dan "Listener aktif: 1".
