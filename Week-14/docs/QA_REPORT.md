# Laporan Final QA — RoomCheck 1.0.0 (Sprint 12)

> Aturan validasi materi: **catat hasil, bukti, dan bug**. Centang hanya setelah pengujian benar-benar dijalankan pada
> **build kandidat rilis** (APK production), bukan hanya Expo Go. Isi juga di aplikasi: *Profil → Pengaturan → Kesiapan Rilis*.

## A. Pemeriksaan otomatis (sudah dijalankan saat pembuatan kode)
| Pemeriksaan | Hasil | Cara mengulang |
|---|---|---|
| TypeScript tanpa error | LULUS | `npm run typecheck` |
| Bundel JS Android (development & production) | LULUS | `npx expo export --platform android` |
| Konfigurasi per environment (nama, debug, cleartext) | LULUS — production: debug **false**, cleartext **false**; dev: debug true | `npm run config:dev`, lihat `app.config.js` |
| Manifest Android hasil `expo prebuild` (production) | LULUS — hanya CAMERA, INTERNET, POST_NOTIFICATIONS, VIBRATE; RECORD_AUDIO/storage/overlay dihapus | `npx expo prebuild --platform android --no-install` |
| Audit keamanan 6 butir (diuji juga dengan kasus pelanggaran → terdeteksi) | 4 LULUS + 2 PERINGATAN (API masih alamat contoh; `projectId` EAS belum diisi) | `npm run audit:release` |
| Error handling (server HTTP uji: JSON valid, HTML, objek salah bentuk, 404, 503, server mati, request dibatalkan) | LULUS — pesan UI sesuai materi | — |
| Penyamaran token pada log | LULUS | — |

## B. Pengujian pada perangkat — **ISI SETELAH ANDA MENJALANKANNYA**
**Perangkat uji:** ________________ (model, Android/iOS, versi OS, ukuran layar) · **Build:** ________ (APK EAS #…) · **Tanggal:** ________

### B1. Skenario wajib
| # | Skenario | Langkah ringkas | Hasil | Bukti (foto/rekaman/catatan) |
|---|---|---|---|---|
| 1 | Functional | Kamar → Mulai Inspeksi → isi checklist + foto → Simpan → cek Riwayat & Laporan | ☐ Lulus ☐ Gagal | |
| 2 | Integration | Daftar kamar dari API HTTPS; notifikasi diterima; token tersimpan di server | ☐ Lulus ☐ Gagal | |
| 3 | Permission & device | Izin kamera diminta saat tombol foto; izin notifikasi; sensor bergerak | ☐ Lulus ☐ Gagal | |
| 4 | Release build | Semua di atas dijalankan pada **APK production** | ☐ Lulus ☐ Gagal | |

### B2. Final QA 8 butir
| # | Kriteria | Hasil | Bukti |
|---|---|---|---|
| 1 | Seluruh fitur utama dapat dijalankan | ☐ | |
| 2 | Navigasi antarhalaman berjalan benar | ☐ | |
| 3 | API dan konektivitas diuji (online, offline, pulih) | ☐ | |
| 4 | Permission perangkat berfungsi sesuai kebutuhan (izin ditolak → pesan jelas) | ☐ | |
| 5 | Notifikasi diuji (foreground, background, ditutup; tap → halaman) | ☐ | |
| 6 | Kamera dan sensor diuji | ☐ | |
| 7 | Kompatibilitas ukuran layar (HP kecil, HP besar, tablet/landscape) | ☐ | |
| 8 | Tidak ada error kritis pada alur utama | ☐ | |

### B3. Bug yang ditemukan
| # | Deskripsi | Tingkat | Status |
|---|---|---|---|
| | | | |

## C. Definition of Done (8)
UI final konsisten & responsif ☐ · Error handling diuji ☐ · Production config & security ditinjau ☐ · Application ID & versioning benar ☐ · Final validation selesai ☐ · Production build berhasil dibuat ☐ · Build diinstal dan dijalankan ☐ · Demo & bukti pengujian tersedia ☐
