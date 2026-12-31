// Data pengumuman lokal. Notifikasi membawa `data.id` yang dicocokkan ke daftar ini (deep linking).
export type Announcement = { id: string; title: string; body: string; date: string };

export const ANNOUNCEMENTS: Announcement[] = [
  {
    id: '101',
    title: 'Jadwal Pembersihan Kamar Diperbarui',
    body: 'Pembersihan kamar kini dilakukan setiap Selasa dan Jumat pukul 09.00–11.00. Mohon kosongkan lantai dari barang pribadi.',
    date: '01/12/2026',
  },
  {
    id: '102',
    title: 'Pemeliharaan AC Blok B',
    body: 'Teknisi akan memeriksa AC kamar B01–B03 pada hari Kamis. Penghuni diminta memberi akses kamar.',
    date: '30/11/2026',
  },
  {
    id: '103',
    title: 'Pengingat Inspeksi Rutin',
    body: 'Inspeksi rutin bulanan dilakukan akhir pekan ini. Pastikan checklist setiap kamar terisi.',
    date: '28/11/2026',
  },
];
