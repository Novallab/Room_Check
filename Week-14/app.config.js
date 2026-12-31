/**
 * Konfigurasi dinamis (Sprint 12 · Production configuration).
 * Memperluas app.json dengan nilai yang bergantung pada environment:
 *
 *   APP_ENV     = development | preview | production
 *   DEBUG_MODE  = true | false
 *
 * Nilai berasal dari:
 *   - .env.development / .env.production (saat `npx expo start` / `expo export`)
 *   - blok "env" pada profil di eas.json (saat `eas build`)
 *
 * PENTING: variabel ini TIDAK rahasia (ikut terbundel di aplikasi). Jangan simpan secret di sini
 * atau di variabel EXPO_PUBLIC_*.
 */
module.exports = ({ config }) => {
  const appEnv = ['development', 'preview', 'production'].includes(process.env.APP_ENV)
    ? process.env.APP_ENV
    : 'development';
  const isProduction = appEnv === 'production';
  // Default aman: debug hanya menyala bila DIMINTA secara eksplisit dan bukan production.
  const debugMode = !isProduction && String(process.env.DEBUG_MODE ?? 'true').toLowerCase() === 'true';

  const name =
    appEnv === 'development' ? `${config.name} (Dev)` : appEnv === 'preview' ? `${config.name} (QA)` : config.name;

  return {
    ...config,
    name,
    plugins: [
      ...(config.plugins ?? []),
      // HTTP polos (json-server di LAN) hanya diizinkan di luar production. Production wajib HTTPS.
      ['expo-build-properties', { android: { usesCleartextTraffic: !isProduction } }],
    ],
    extra: { ...(config.extra ?? {}), appEnv, debugMode },
  };
};
