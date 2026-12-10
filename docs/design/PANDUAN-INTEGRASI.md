# Panduan integrasi ke Claude Code

## A. Isi paket ini dan tempatnya di repo

| File di paket | Taruh di repo |
|---|---|
| `DESIGN.md` | folder utama repo |
| `css/tokens.css` | `css/tokens.css` |
| `.stylelintrc.json` | folder utama repo |
| `docs/design/mockup/*.dc.html` | `docs/design/mockup/` (rujukan saja, bukan kode aplikasi) |
| `docs/design/logo/...svg` | `docs/design/logo/` |
| `docs/design/screenshot/*.png` | `docs/design/screenshot/` (16 gambar: tiap layar dan keadaannya) |

## B. Langkah

1. **Buat branch baru** sebelum apa pun, mis. `desain-v2`. Versi 1.3.0 yang dipakai toko tetap aman.
2. **Tangkapan layar** sudah ada di paket (`docs/design/screenshot/`), tidak perlu dibuat lagi.
3. **Salin isi paket** ke repo sesuai tabel A, lalu commit: "Tambah DESIGN.md dan token desain".
4. **Tambahkan ke CLAUDE.md** (buat kalau belum ada):

   ```
   ## Desain
   @DESIGN.md
   Sebelum mengubah tampilan apa pun, ikuti DESIGN.md.
   Jangan menulis warna atau ukuran baru di luar css/tokens.css.
   Mockup rujukan ada di docs/design/mockup dan docs/design/screenshot.
   ```

5. **Buka Claude Code di folder repo**, cek dengan `/memory` bahwa DESIGN.md ikut termuat.
6. **Kirim prompt tahap 1** (bagian C). Minta rencana dulu, baca, setujui, baru jalan.
7. **Kerjakan per tahap**, satu tahap satu commit, cek di HP tiap selesai tahap.
8. **Rilis sebagai 1.4.0** setelah semua tahap lolos dan dicoba di HP toko.

## C. Prompt untuk Claude Code

### Tahap 1 — fondasi (belum mengubah layar)
```
Baca DESIGN.md. Tugas tahap ini: fondasi saja, jangan ubah susunan layar.
1. Pakai css/tokens.css sebagai satu-satunya sumber nilai. Ganti semua warna, ukuran huruf, jarak, sudut di CSS lama dengan variabel token yang paling dekat. Kalau ada nilai yang tidak punya padanan, daftar dulu dan tanya aku.
2. Hapus definisi ganda (--text, --muted, dll.).
3. Pasang Stylelint dengan .stylelintrc.json, jalankan, dan pastikan bersih.
4. Pastikan tokens.css ikut di-cache service worker.
Tunjukkan rencana dulu sebelum mengubah file. Naikkan versi ke 1.4.0-beta.1.
```

### Tahap 2 — komponen
```
Tahap 2: buat css/components.css berisi semua komponen di DESIGN.md bagian 4, memakai token saja.
Buat halaman tersembunyi #/gaya yang menampilkan semua komponen dan keadaannya (aktif, pasif, nonaktif, error).
Belum mengganti layar. Tunjukkan rencana dulu.
```

### Tahap 3 — layar, satu per satu
```
Tahap 3: terapkan layar [NAMA LAYAR] sesuai DESIGN.md bagian 6 dan mockup docs/design/mockup/[FILE].dc.html
(serta screenshot-nya). Pakai hanya komponen dari components.css. Jangan ubah logika data, sinkron, atau struk
kecuali disebut di spesifikasi. Sebutkan perubahan perilaku yang ikut terjadi.
```
Urutan yang disarankan: Beranda → Kasir → Transaksi tersimpan → PIN admin → Catatan bon → Riwayat → Barang baru → Ubah data barang → Update stok → Pengaturan.

Catatan penting untuk Kasir dan PIN (sebutkan saat tahap itu):
- Uang lebih memakai keypad di dalam aplikasi (1–9, 0, 00, 000), keyboard HP tidak muncul.
- PIN menjadi 6 angka. Tanyakan ke Claude Code bagaimana PIN 4 angka yang lama dimigrasikan.

## D. Setiap update fitur setelahnya

1. Jelaskan fiturnya ke Claude Code seperti biasa.
2. Kalau fitur butuh komponen yang belum ada, minta Claude Code mengusulkan tambahan untuk DESIGN.md dulu.
3. Sebelum commit: Stylelint bersih, buka `#/gaya`, cek di HP.
