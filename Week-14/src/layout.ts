import { useWindowDimensions } from 'react-native';

/**
 * Responsive layout (Sprint 12): memakai lebar & tinggi layar SAAT INI (bukan satu ukuran perangkat),
 * sehingga ikut berubah saat rotasi atau mode split-screen.
 *   - isTablet     : sisi terpendek ≥ 600 dp
 *   - columns      : daftar 2 kolom bila lebar ≥ 700 dp
 *   - contentMaxW  : batas lebar konten agar teks tidak terlalu panjang di layar lebar
 */
export function useLayout() {
  const { width, height, fontScale } = useWindowDimensions();
  const isLandscape = width > height;
  const isTablet = Math.min(width, height) >= 600;
  const columns = width >= 700 ? 2 : 1;
  const contentMaxW = width >= 700 ? 840 : 640;
  return { width, height, fontScale, isLandscape, isTablet, columns, contentMaxW };
}
