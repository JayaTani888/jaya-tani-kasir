# DESIGN.md — Jaya Tani Kasir

Panduan desain resmi untuk aplikasi kasir dan stok Toko Jaya Tani (PWA, HTML/CSS/JS tanpa framework).
Berlaku mulai versi 2.0.0. Sumber gambar: folder `docs/design/` (mockup `.dc.html`, screenshot tiap layar dan keadaannya di `docs/design/screenshot/`, dan logo).

**Aturan nomor satu:** fitur baru disusun dari token dan komponen di dokumen ini. Jangan membuat warna,
ukuran huruf, jarak, sudut, atau bayangan baru. Kalau benar-benar perlu komponen baru, tambahkan dulu ke
dokumen ini (bagian 4), baru dipakai di kode.

---

## 1. Siapa penggunanya

- Pemilik toko dan kasir toko pertanian di Pamona Barat, Poso. Sebagian sudah berumur dan bermata minus/plus.
- Melayani sambil berdiri, sering satu tangan, pembeli menunggu.
- HP Android + Chrome, layar 360–412 px. Listrik dan internet sering padam.
- Admin dari jarak jauh (adm. dev) butuh nomor versi dan pesan error yang bisa diikuti pengguna.

## 2. Prinsip (urut prioritas)

1. **Kasir dulu.** Layar dan tombol yang paling sering dipakai paling besar dan paling depan.
2. **Kasus paling umum cukup satu ketukan.** Default mengikuti kebiasaan toko: eceran, uang pas.
3. **Terbaca tanpa kacamata.** Angka dan harga hitam tebal. Tidak ada huruf miring atau abu-abu pudar.
4. **Bahasa toko, bukan istilah sistem.** "Jerigen", "Bon", "Uang pas", "AJI BASS 1 Liter".
5. **Tidak ada yang hilang saat listrik padam.** Semua jalan offline, status sinkron selalu terlihat.
6. **Aksi berisiko dikunci PIN dan berjejak.** Data tidak pernah benar-benar dihapus, hanya ditandai.

## 3. Token

Semua token ditulis di satu file: `css/tokens.css` (sudah disediakan). Komponen hanya boleh memakai
token **semantik** (`--color-*`, `--text-*`, `--space-*`, `--radius-*`), tidak pernah nilai mentah.

### 3.1 Warna

| Token | Nilai | Dipakai untuk |
|---|---|---|
| `--color-action` | #1f7a28 | Tombol utama, pilihan aktif, garis isian aktif. Teks putih di atasnya 5,4:1 |
| `--color-action-press` | #17611f | Saat ditekan; teks dan ikon hijau |
| `--color-action-deep` | #0f3d14 | Teks di atas `--color-success-bg` saat terpilih |
| `--color-success-bg` | #e6f2e3 | Latar ikon menu, chip status baik, kotak kembalian |
| `--color-page` | #f3f6f1 | Latar halaman |
| `--color-surface` | #ffffff | Kartu, bilah atas, bilah bawah, sheet |
| `--color-surface-muted` | #eef0ee | Tombol keypad, tombol tutup, ikon netral |
| `--color-text` | #111811 | Semua teks dan angka |
| `--color-text-muted` | #3e4741 | Label isian, keterangan |
| `--color-text-faint` | #4f5852 | Catatan kaki (14 px) saja |
| `--color-icon-muted` | #5d665f | Ikon panah di baris menu |
| `--color-border-input` | #7d847f | Tepi isian dan tombol sekunder (≥3:1) |
| `--color-border` | #d6dbd7 | Tepi kartu |
| `--color-divider` | #e3e8e3 | Pemisah baris di dalam kartu |
| `--color-bon` | #9a4a07 | Bon, tombol Simpan bon, status offline |
| `--color-bon-text` | #8a3f06 | Teks di atas `--color-bon-bg` |
| `--color-bon-text-deep` | #5b2a04 | Teks panjang di atas `--color-bon-bg` |
| `--color-bon-bg` | #fff1e0 | Kotak bon, uang kurang, stok hampir habis |
| `--color-danger` | #b3261e | Hapus, Batalkan, Kosongkan |
| `--color-danger-text` | #8c1d18 | Teks di atas `--color-danger-bg` |
| `--color-danger-bg` | #fbe9e7 | Chip status error |
| `--color-overlay` | rgba(15,20,17,.45) | Latar gelap di belakang sheet |
| `--color-on-action-soft` | rgba(255,255,255,.16) | Kotak ikon di tombol Kasir beranda, tombol di layar kamera *(2.0.0)* |
| `--color-camera` | #0b0f0c | Latar layar kamera scan barang *(2.0.0)* |

Tidak ada gradasi. Tombol Kasir di beranda berwarna `--color-action` polos.

### 3.2 Huruf

Huruf sistem (`Roboto, system-ui, sans-serif`) supaya tampil offline. Tebal: 400, 500, 600, 700, 800, 900.

| Token | Ukuran | Dipakai untuk |
|---|---|---|
| `--text-total` | 32 px / 900 | TOTAL, total bon belum lunas, judul Kasir di beranda (800) |
| `--text-hero` | 28 px | Kembalian, tombol angka/plus-minus |
| `--text-xl` | 24 px | Jumlah barang, judul hasil ("Transaksi tersimpan") |
| `--text-lg` | 22 px | Judul layar, nama barang terpilih, tombol Selesai |
| `--text-md` | 20 px | Isi isian, tombol, baris menu, subtotal |
| `--text-base` | 18 px | Teks biasa, keterangan, tombol pilihan |
| `--text-sm` | 16 px | Label isian, chip status, badge |
| `--text-xs` | 14 px | Catatan kaki dan nomor versi saja |

Tidak ada ukuran di luar 8 tingkat ini. Pengaturan "Ukuran tulisan" mengalikan semuanya ×1,12 (Besar) atau ×1,25 (Sangat besar).

### 3.3 Jarak, sudut, bayangan

- Jarak: `--space-1` 4, `--space-2` 8, `--space-3` 12, `--space-4` 16, `--space-5` 20, `--space-6` 24 (px). Jarak 6, 10, 14 boleh hanya lewat `--space-1-5` (6), `--space-2-5` (10), `--space-3-5` (14).
- Sudut: `--radius-sm` 10 (isian kecil, chip nominal), `--radius-md` 12 (isian, tombol), `--radius-lg` 14 (kartu, tombol Selesai), `--radius-xl` 20 (sheet atas), `--radius-pill` 999.
- Bayangan: tidak dipakai. Pemisahan pakai tepi `--color-border`.
- Target ketuk minimal **48 px** tinggi (ikon tombol minimal 44 × 44).

## 4. Komponen

Nama kelas di bawah adalah usulan; pertahankan konsisten di seluruh kode.

| Komponen | Kelas | Spesifikasi |
|---|---|---|
| Bilah atas | `.topbar` | Tinggi 64, latar putih, tepi bawah. Kiri: tombol kembali 48×48 (ikon panah 26). Judul `--text-lg` 800. Kanan: chip status. Beranda: logo toko (tinggi 36) + chip sinkron |
| Chip status | `.chip-status` + `--ok`/`--warn`/`--error` | Pill, titik 9–10 px, `--text-sm` 700. Ok: hijau muda/teks hijau. Warn (offline, antrean kirim): bon-bg/bon-text. Error (printer belum siap): danger-bg/danger-text. **Semua status ada di bilah atas.** |
| Tombol utama | `.btn-primary` | Tinggi 56 (Selesai: 58), latar `--color-action`, teks putih `--text-md` 800. **Satu per layar.** |
| Tombol sekunder | `.btn-secondary` | Tinggi 50–56, latar putih, tepi 2 px `--color-border-input`, teks `--color-text` 700. Dipakai untuk Batal |
| Tombol garis hijau | `.btn-outline` | Seperti sekunder tapi tepi dan teks `--color-action` (Transaksi baru, Kirim sekarang) |
| Tombol bahaya | `.btn-danger` | Latar putih, tepi dan teks `--color-danger`. Tidak pernah berupa blok merah penuh |
| Tombol bon | `.btn-bon` | Latar `--color-bon`, teks putih. Hanya untuk "Simpan sebagai bon" |
| Tombol teks | `.btn-link` | Tanpa latar, garis bawah, `--color-action`, tinggi ketuk ≥44 lewat padding |
| Pilihan salah satu | `.segmented` | Grid 2–3 kolom dalam bingkai 2 px hijau, tinggi 48–52. Aktif: latar hijau, teks putih. Pasif: putih, teks hijau tua. **Menggantikan semua kotak centang untuk pilihan tunggal.** |
| Pilihan tombol terpisah | `.choice-grid` | Grid 3 kolom tombol tinggi 48–52 berjarak 6–8. Aktif: latar hijau penuh (atau `.--soft`: tepi 3 px hijau + latar hijau muda). Dipakai untuk Cara bayar, Dijual per |
| Chip pilihan | `.chip-choice` | Pill tinggi 44, untuk alasan koreksi dan filter tanggal |
| Isian | `.field` | Label di atas (`--text-sm` 700 muted), kotak tinggi 52–56, tepi 2 px `--color-border-input`, isi `--text-md`. Petunjuk di **bawah** kotak (`--text-sm`), tidak pernah di dalam label |
| Kolom cari | `.search` | Isian dengan ikon kaca pembesar di kiri. Di Kasir: tombol kamera 46×46 di kanan (tempat scanner v2.0) |
| Stepper jumlah | `.stepper` | Tombol − dan + 52–56 × 56, angka di tengah `--text-xl` 800 + satuan `--text-sm` |
| Kartu | `.card` | Putih, tepi 1 px `--color-border`, radius 14, padding 14. Kartu aktif/terpilih: tepi 2 px `--color-action` |
| Baris menu | `.menu-row` | Tinggi ≥62, ikon bulat 40 (latar hijau muda, ikon hijau tua), label `--text-md` 600, panah kanan. Dalam kartu, dipisah `--color-divider` |
| Baris daftar | `.list-row` | Nama `--text-md` 700, detail `--text-base` muted, nilai kanan `--text-md` 800 |
| Kotak ringkasan | `.summary` | Latar hijau muda (kembalian, stok jadi) atau bon-bg (uang kurang, bon belum lunas). Label kiri 700, angka kanan 900 |
| Badge | `.badge` | Pill `--text-sm` 700. Bon belum lunas: bon-bg + bon-text |
| Bilah bawah | `.bottombar` | Putih, tepi atas, padding 12/16/16, menempel di bawah. Berisi aksi utama layar |
| Sheet | `.sheet` | Muncul dari bawah, radius atas 20, di atas overlay. Judul `--text-lg` 800 + tombol tutup 44 bulat |
| Keypad angka | `.keypad` | Grid 3 kolom tombol `--color-surface-muted`, tinggi 50 (PIN: 62), angka `--text-xl`/`--text-hero` 800 |
| Keadaan kosong | `.empty` | Teks `--text-base` muted di dalam kartu, berisi petunjuk langkah berikutnya |

Tambahan versi 2.0.0 (dari mockup yang sama atau untuk fitur scan kamera):

| Komponen | Kelas | Spesifikasi |
|---|---|---|
| Tombol Kasir beranda | `.kasir-cta` | Blok `--color-action` tinggi ≥124, kotak ikon 64 (`--color-on-action-soft`), judul `--text-total` 800, panah kanan |
| Judul grup | `.group-title` | `--text-base` 700 muted di atas kartu baris menu ("Kelola barang") |
| Kredit | `.credit` | Logo kredit 20 px + "Versi x.y.z" `--text-xs` (bagian 8) |
| Kotak keterangan | `.note` (`--ok`/`--danger`) | Ikon + teks `--text-sm`, latar bon-bg (umum), hijau muda, atau danger-bg. Untuk keterangan stok menipis, koreksi butuh PIN, dsb. |
| Titik PIN | `.pin-dots`, `.pin-msg` | 6 titik 22 px bertepi 3 px hijau; terisi = hijau; salah = merah. Pesan di bawahnya |
| Pemberitahuan | `.toast` (`--ok`/`--err`) | Kotak gelap di atas bilah bawah, teks putih `--text-base`, boleh berisi satu tombol `.toast__btn` |
| Pratinjau struk | `.struk` | Tepi putus-putus, huruf mono `--text-xs`, 32 (58 mm) atau 48 (80 mm) karakter |
| Angka ringkas | `.stat` | Kotak putih bertepi: label `--text-sm` + angka `--text-lg` 900 (Riwayat: Penjualan, Transaksi) |
| Kartu transaksi | `.trx` | Kartu bisa dibuka-tutup: jam · jumlah barang, total, chip Lunas/Bon; terbuka = tepi hijau, isi rincian + grid aksi 2×2. Batal: total dicoret |
| Foto barang | `.photo-grid`, `.photo`, `.photo--add`, `.thumb` | Kotak foto persegi radius 12 (tombol hapus bulat 36), kotak tambah bergaris putus. `.thumb` 56 px untuk daftar |
| Layar kamera | `.scanner` | Layar penuh `--color-camera`: kepala (tutup 48, judul), petunjuk, video dengan bingkai persegi putih 4 px, tombol jepret bulat 76 px, tombol teks putih (Galeri, Cari manual). Panel hasil putih dari bawah (radius atas 20) |
| Calon barang | `.cand` (`.is-top`) | Tombol baris: gambar kecil + nama `--text-md` 800 + keterangan. Paling mungkin: tepi hijau + latar hijau muda |
| Putaran tunggu | `.spin` | Lingkaran 22 px bertepi 3 px, berputar (diam bila "kurangi gerakan") |

Ikon: SVG garis buatan sendiri, viewBox 24, stroke 2–2,5, ujung bulat, ditulis inline. Tidak memakai emoji.

## 5. Struktur navigasi dan aturan menaruh fitur

```
Beranda
├── Kasir (tombol besar)
├── Kelola barang:  Barang baru · Ubah data barang · Update stok
├── Catatan:        Riwayat transaksi · Catatan bon (badge belum lunas)
└── Lainnya:        Pengaturan (tampilan, printer, sinkron, admin ber-PIN)
```

- Dipakai saat melayani pembeli → **masuk ke layar Kasir**, bukan tombol baru di beranda. (Scanner v2.0 = tombol kamera di kolom cari.)
- Mengelola data barang → baris baru di grup **Kelola barang**.
- Catatan/laporan → baris baru di grup **Catatan**.
- Setelan atau hal teknis (koneksi Sheets, PIN, URL) → **Pengaturan admin** di balik PIN. Tidak pernah tampil ke kasir biasa.
- Beranda: satu tombol Kasir besar, sisanya **baris menu**. Grup baru boleh ditambah, tetapi bukan kotak-kotak.

## 6. Spesifikasi layar (rujuk mockup di `docs/design/mockup/`)

**Beranda** (`Main.dc.html`): bilah atas putih (logo + chip sinkron). Tombol Kasir hijau, tinggi ≥124, ikon 36 di kotak 64, "Kasir" 32/800 + "Mulai melayani pembeli". Tiga grup baris menu. Paling bawah: kredit Sinnu Daya Digital lalu "Versi x.y.z" (lihat bagian 8).

**Kasir** (`Kasir.dc.html`):
- Kolom cari (pencarian per kata, mis. "aji 5") + tombol kamera.
- Kartu barang terpilih (tepi hijau 2 px): nama + stok, `.segmented` Eceran (satuan)/Kemasan, stepper, harga per satuan, tombol teks "Ubah harga", tombol "Tambah ke belanja".
- "Ubah harga" membuka kotak bon-bg berisi isian "Harga khusus per …" + catatan "Harga normal Rp… tetap tercatat di Sheets". Labelnya berganti jadi "Pakai harga normal".
- Daftar belanja: judul + jumlah, tombol teks merah "Kosongkan", baris dengan tombol hapus 44×44.
- Bilah bawah: `.choice-grid` **Uang pas | Uang lebih | Bon** (Bon aktif berwarna `--color-bon`), baris "Total · n barang" 32/900, tombol Selesai.
  - **Uang pas** (default): Selesai langsung menyimpan. Label "Selesai · uang pas".
  - **Uang lebih**: kotak "Uang diterima" (tepi hijau 3 px) + tombol hapus satu angka; kotak Kembalian; **keypad angka di dalam aplikasi: 1–9, 0, 00, 000.** Keyboard bawaan HP tidak dipakai (input `readonly` / `inputmode="none"`). Kalau uang < total: kotak berubah bon-bg "Uang kurang Rp…", tombol Selesai abu-abu dan tidak aktif, label "Uang masih kurang". Kalau cukup: "Selesai · kembali Rp…". Saat mode ini aktif, bilah bawah memanjang dan area atas boleh tergulung; total dan tombol Selesai tetap terlihat.
  - **Bon**: isian Nama pelanggan (dengan saran pelanggan lama) + Dibayar sekarang. Tombol "Simpan sebagai bon" berwarna bon.

**Transaksi tersimpan** (`KasirSelesai.dc.html`): ikon centang, "Transaksi tersimpan", ringkasan total/uang diterima/kembalian, pratinjau struk 58 mm (32 karakter per baris, ASCII). Bilah bawah: Cetak struk (utama), Kirim ke WA, Transaksi baru.

**Barang baru** (`BarangBaru.dc.html`): Nama barang*, Ukuran + Jenis (2 kolom), **Dijual per*** (`.choice-grid` Karung/Jerigen/Dus/Botol/Bungkus/Slop + tombol garis putus "+ Satuan lain" yang membuka isian bebas, mis. "lembar"; satuan baru disimpan dan muncul sebagai pilihan berikutnya). Harga per [satuan] + Stok awal. "Bisa dibeli eceran?" `.segmented` Ya/Tidak; Ya membuka kartu "Aturan eceran" (isi 1 kemasan, harga per satuan eceran). Bilah bawah: Batal (1 bagian) + Simpan barang (2 bagian). Label yang menyebut satuan ikut berubah sesuai pilihan.

**Ubah data barang** (`UbahBarang.dc.html`): kolom cari, jumlah hasil, daftar baris (nama, harga kemasan | eceran, chip stok: hijau normal, bon-bg bila hampir habis). Ketuk baris → formulir Barang baru yang sudah terisi.

**Update stok** (`UpdateStok.dc.html`): cari barang, kartu terpilih dengan stok sekarang. `.segmented` **Barang masuk | Koreksi**. Barang masuk: stepper + kotak "Stok jadi". Koreksi: jumlah sebenarnya (kemasan + eceran), chip alasan (Salah hitung/Rusak/Hilang), keterangan "Koreksi butuh PIN admin". Tetap disimpan sebagai mutasi, bukan menimpa angka.

**Riwayat transaksi** (`Riwayat.dc.html`): chip tanggal (Hari ini/Kemarin/Pilih tanggal), dua kotak ringkasan (Penjualan, Transaksi). Kartu transaksi bisa dibuka-tutup: jam · jumlah barang, total 22/900, chip Lunas/Bon. Saat terbuka: rincian barang + grid 2×2: Cetak ulang (utama), Kirim ke WA, Ubah 🔒, Batalkan 🔒 (bahaya).

**Catatan bon** (`CatatanBon.dc.html`): kotak bon-bg "Belum lunas" Rp…, "dari n pelanggan". Cari pelanggan. Baris pelanggan: nama, jumlah bon · terakhir, sisa (bon-text 900), tombol Bayar. Bayar membuka **sheet**: pilihan Lunasi / nominal cepat, isian Jumlah dibayar, kotak "Sisa setelah bayar", Simpan pembayaran, tautan Lihat rincian bon dan Ubah/hapus (PIN).

**Pengaturan** (`Pengaturan.dc.html`): kartu Ukuran tulisan (`.segmented` Normal/Besar/Sangat besar + contoh yang langsung berubah), kartu Printer struk (chip status, nama printer, Tes cetak, Ganti printer), kartu Simpan ke Google Sheets (waktu terakhir terkirim, Kirim sekarang), baris Pengaturan admin 🔒, "Versi x.y.z". **Koneksi Sheets (URL, kunci API) hanya di Pengaturan admin.**

**PIN admin** (`PinAdmin.dc.html`): sheet di atas overlay. Judul + tujuan ("Untuk: batalkan transaksi 21.30"), `.segmented` adm. user/adm. dev, **6 titik PIN**, pesan ("Ketik 6 angka" → "PIN diterima"), keypad 62 px, tombol Lanjutkan aktif setelah 6 angka, catatan bahwa perubahan dicatat bersama nama admin dan waktu.

**Scan barang dengan kamera** (versi 2.0.0, tombol kamera di kolom cari Kasir): layar `.scanner` penuh. Arahkan
kemasan ke bingkai lalu tekan tombol jepret. Hasil muncul di panel putih: 1–3 calon `.cand` (yang paling mungkin di atas).
Bila yakin, barang langsung dipilih. Memilih calon menutup kamera dan membuka **kartu barang di Kasir** (pilih Eceran/Kemasan
dan jumlah seperti biasa). Tombol "Bukan ini · cari manual" membuka kolom cari di panel. Foto contoh tiap barang diatur di
formulir barang (bagian "Foto untuk scan", `.photo-grid`).

Belum didesain (ikuti komponen yang ada bila dibuat): isi Pengaturan admin, layar ubah transaksi, mode gelap.

## 7. Bahasa

- Bahasa Indonesia sehari-hari. Angka: titik ribuan, tanpa desimal untuk rupiah ("Rp187.000").
- Nama barang selalu dengan ukurannya ("AJI BASS 1 Liter"). Kemasan disebut dengan kata toko ("jerigen", "karung").
- Tombol memakai kata kerja ("Simpan barang", "Cetak struk"), bukan "OK"/"Submit".
- Pesan error berupa langkah perbaikan, bukan kode teknis.

## 8. Kredit Sinnu Daya Digital

- Hanya versi **06b lockup kredit abu-abu** (`docs/design/logo/sinnu-daya-digital-06b-credit-lockup-grey.svg`), tinggi **20 px**, warna asli tidak diubah.
- Hanya **satu tempat**: paling bawah Beranda, di atas teks versi, jarak ≥8 px dari elemen lain.
- Tidak di bilah atas, splash screen, atau ikon aplikasi. Tidak memakai versi berwarna. Tidak lebih menonjol dari logo Toko Jaya Tani.
- File harus ikut di-cache service worker (offline).

## 9. Teknis yang wajib dijaga

- Tetap PWA tanpa framework dan tanpa proses build. Semua aset (ikon, logo) disimpan lokal dan di-cache.
- Satu sumber token: `css/tokens.css`. Komponen di `css/components.css`. Layar hanya menyusun kelas.
- **Larangan warna mentah:** di luar `tokens.css` tidak boleh ada `#hex`, `rgb()`, atau `rgba()`. Dicek dengan Stylelint (`.stylelintrc.json` disediakan).
- Halaman katalog tersembunyi `#/gaya` menampilkan semua komponen dalam semua keadaannya. Buka setelah setiap perubahan tampilan.
- Lebar ≥880 px boleh dua kolom di Kasir (kiri isian, kanan daftar belanja + pembayaran) dengan komponen yang sama.

## 10. Cara mengubah dokumen ini

1. Usulan perubahan desain dibahas dulu, lalu dokumen ini diperbarui.
2. Baru setelah itu kode diubah.
3. Catat perubahan di bagian 11.

## 11. Riwayat

- 2026-12-10 — Versi pertama. Dasar: mockup v2, briefing desain versi 1.3.0, panduan logo Sinnu Daya Digital v1.
- 2026-12-11 — Dipakai di aplikasi versi 2.0.0 (bukan 1.4.0). Tambah 2 token (`--color-on-action-soft`, `--color-camera`),
  komponen tambahan di bagian 4, dan layar Scan barang di bagian 6. Stylelint diganti sementara oleh
  `python dev/cek-warna.py` (aturan sama) karena Node.js belum terpasang.
