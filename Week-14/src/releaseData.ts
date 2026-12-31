/**
 * Daftar kriteria Sprint 12 — teks persis dari materi Week 14.
 * Status disimpan di store (release.checks) dengan kunci id di bawah.
 */
export type CheckItem = { id: string; text: string };

export const SECURITY_ITEMS: CheckItem[] = [
  { id: 'sec1', text: 'Tidak ada API secret atau private key di source code.' },
  { id: 'sec2', text: 'Debug mode dinonaktifkan pada production.' },
  { id: 'sec3', text: 'Permission hanya diberikan sesuai kebutuhan fitur.' },
  { id: 'sec4', text: 'Log tidak menampilkan token atau data sensitif.' },
  { id: 'sec5', text: 'API production menggunakan HTTPS.' },
  { id: 'sec6', text: 'Konfigurasi dan akses diperiksa sebelum build.' },
];

export const QA_ITEMS: CheckItem[] = [
  { id: 'qa1', text: 'Seluruh fitur utama dapat dijalankan.' },
  { id: 'qa2', text: 'Navigasi antarhalaman berjalan benar.' },
  { id: 'qa3', text: 'API dan konektivitas diuji.' },
  { id: 'qa4', text: 'Permission perangkat berfungsi sesuai kebutuhan.' },
  { id: 'qa5', text: 'Notifikasi diuji.' },
  { id: 'qa6', text: 'Lokasi, kamera, dan sensor diuji bila digunakan.' },
  { id: 'qa7', text: 'Kompatibilitas Android/iOS dan ukuran layar diuji.' },
  { id: 'qa8', text: 'Tidak ada error kritis pada alur utama.' },
];

export const SCENARIO_ITEMS: (CheckItem & { hint: string })[] = [
  { id: 'sc1', text: 'Functional test', hint: 'Jalankan alur utama dari awal sampai akhir: lihat kamar → inspeksi + foto → simpan → riwayat → laporan.' },
  { id: 'sc2', text: 'Integration test', hint: 'Pastikan API, notifikasi, dan layanan eksternal berjalan (daftar kamar dari server, push diterima, token tersimpan).' },
  { id: 'sc3', text: 'Permission & device test', hint: 'Verifikasi kamera, notifikasi, dan sensor pada perangkat nyata (izin diminta saat fitur dipakai).' },
  { id: 'sc4', text: 'Release build test', hint: 'Uji binary production (APK hasil EAS), bukan Expo Go atau development mode.' },
];

export const DOD_ITEMS: (CheckItem & { auto?: 'security' | 'qa' | 'identity' })[] = [
  { id: 'dod1', text: 'UI final konsisten dan responsif.' },
  { id: 'dod2', text: 'Error handling diuji.' },
  { id: 'dod3', text: 'Production config dan security ditinjau.', auto: 'security' },
  { id: 'dod4', text: 'Application ID dan versioning benar.', auto: 'identity' },
  { id: 'dod5', text: 'Final validation selesai.', auto: 'qa' },
  { id: 'dod6', text: 'Production build berhasil dibuat.' },
  { id: 'dod7', text: 'Build diinstal dan dijalankan.' },
  { id: 'dod8', text: 'Demo dan bukti pengujian tersedia.' },
];

/** Permission Android yang memang dibutuhkan fitur aplikasi (allowlist audit keamanan). */
export const ALLOWED_PERMISSIONS: Record<string, string> = {
  'android.permission.INTERNET': 'Mengambil data kamar dari server (ditambahkan otomatis)',
  'android.permission.POST_NOTIFICATIONS': 'Notifikasi pengumuman & pengingat',
  'android.permission.VIBRATE': 'Getar notifikasi (ditambahkan plugin notifikasi)',
  'android.permission.CAMERA': 'Foto bukti inspeksi (diminta saat tombol kamera ditekan)',
};
export const EXPECTED_APP_ID = 'com.roomcheck.app';
