// Alamat API kini diatur lewat environment (lihat src/env.ts, .env.development, .env.production, eas.json).
// File ini dipertahankan agar import lama (`from './config'`) tetap berfungsi.
//
// Development: ubah EXPO_PUBLIC_API_URL di .env.development (IP laptop + port 3000, HP & laptop satu Wi-Fi).
export { API_URL } from './env';
