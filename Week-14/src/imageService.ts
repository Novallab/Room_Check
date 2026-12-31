import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Directory, File, Paths } from 'expo-file-system';

/**
 * Optimasi gambar (Week 13 · "Data & image optimization"):
 *   ✔ Resizing    : lebar maksimum 720 px (contoh materi: 1920×1080 → 720×405)
 *   ✔ Kompresi    : JPEG kualitas 0.7
 *   ✔ Hemat memori: yang disimpan & ditampilkan hanya versi hasil optimasi, bukan foto asli.
 * Izin kamera diminta saat fitur dipakai (bukan saat aplikasi dibuka) dan galeri memakai pemilih sistem (tanpa izin).
 */
export const MAX_WIDTH = 720;
export const JPEG_QUALITY = 0.7;

export type OptimizedPhoto = {
  uri: string;
  width: number;
  height: number;
  originalBytes: number | null;
  optimizedBytes: number | null;
  originalWidth: number;
  originalHeight: number;
};

export class PhotoError extends Error {}

export const formatBytes = (b: number | null): string =>
  b === null ? '—' : b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`;

export const savedPercent = (p: OptimizedPhoto): number | null =>
  p.originalBytes && p.optimizedBytes ? Math.round((1 - p.optimizedBytes / p.originalBytes) * 100) : null;

const photoDir = () => new Directory(Paths.document, 'inspection-photos');

async function optimize(asset: ImagePicker.ImagePickerAsset): Promise<OptimizedPhoto> {
  // 1. Perkecil (hanya bila lebih lebar dari MAX_WIDTH) → rasio gambar terjaga otomatis
  const ctx = ImageManipulator.ImageManipulator.manipulate(asset.uri);
  if (asset.width > MAX_WIDTH) ctx.resize({ width: MAX_WIDTH });
  const rendered = await ctx.renderAsync();
  // 2. Kompres JPEG
  const out = await rendered.saveAsync({ compress: JPEG_QUALITY, format: ImageManipulator.SaveFormat.JPEG });

  // 3. Pindahkan ke penyimpanan permanen (cache bisa dibersihkan sistem)
  const dir = photoDir();
  dir.create({ intermediates: true, idempotent: true });
  const tmp = new File(out.uri);
  const dest = new File(dir, `foto-${Date.now()}.jpg`);
  tmp.copy(dest);
  const optimizedBytes = dest.exists ? dest.size : null;
  try { tmp.delete(); } catch { /* file sementara; abaikan */ }

  return {
    uri: dest.uri,
    width: out.width,
    height: out.height,
    originalBytes: asset.fileSize ?? null,
    optimizedBytes,
    originalWidth: asset.width,
    originalHeight: asset.height,
  };
}

/** Ambil foto dari kamera (izin diminta saat ini juga). Mengembalikan null bila dibatalkan. */
export async function takePhoto(): Promise<OptimizedPhoto | null> {
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) {
    throw new PhotoError(perm.canAskAgain
      ? 'Izin kamera diperlukan untuk mengambil foto bukti.'
      : 'Izin kamera ditolak. Aktifkan di Pengaturan perangkat, atau pilih foto dari galeri.');
  }
  const res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 });
  if (res.canceled || !res.assets?.[0]) return null;
  return optimize(res.assets[0]);
}

/** Pilih foto dari galeri (pemilih sistem, tanpa izin tambahan). */
export async function pickPhoto(): Promise<OptimizedPhoto | null> {
  const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
  if (res.canceled || !res.assets?.[0]) return null;
  return optimize(res.assets[0]);
}

/** Hapus file foto yang dibuang pengguna sebelum disimpan (cegah file yatim). */
export function discardPhoto(uri: string) {
  try { const f = new File(uri); if (f.exists) f.delete(); } catch { /* abaikan */ }
}
