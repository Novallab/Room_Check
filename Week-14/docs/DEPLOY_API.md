# Menyediakan API produksi (HTTPS)

Build production **menolak HTTP polos**, jadi aplikasi membutuhkan endpoint **HTTPS**. Contoh di `.env.production` / `eas.json`
(`https://api.roomcheck.example.com`) hanya placeholder.

## Opsi cepat: json-server di layanan hosting (mis. Render / Railway / Fly.io)
1. Buat repositori berisi `db.json`, `package.json` (dependensi `json-server`).
2. Buat *Web Service* Node dengan perintah start:
   ```
   npx json-server --watch db.json --port $PORT --host 0.0.0.0
   ```
3. Hosting menyediakan HTTPS otomatis. Salin URL-nya (mis. `https://roomcheck-api.onrender.com`).
4. Isi URL itu di **`.env.production`** dan **`eas.json`** (`build.production.env.EXPO_PUBLIC_API_URL`), lalu `npm run audit:release`.

## Catatan jujur
- json-server **tidak punya autentikasi** dan datanya bisa hilang saat layanan restart (tier gratis) → cukup untuk demo tugas, **bukan** untuk data pengguna sungguhan.
- Jangan menaruh API key/secret di aplikasi. Secret hanya boleh ada di server.
- Kosongkan koleksi `devices` di `db.json` sebelum dipublikasikan (berisi push token perangkat uji).
- Tanpa hosting: tetap bisa demo production dengan **mode pesawat** (menunjukkan error handling), tetapi daftar kamar akan menampilkan state error.
