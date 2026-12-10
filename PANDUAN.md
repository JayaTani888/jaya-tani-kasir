# Panduan Jaya Tani Kasir (versi 2.0.0)

Jaya Tani Kasir adalah aplikasi web yang dipasang ke layar utama HP (PWA). Aplikasi ini jalan di Android dan iPhone tanpa Play Store atau App Store.

- **Tetap jalan tanpa internet.** Semua input langsung tersimpan di HP.
- **Sinkron otomatis.** Begitu ada internet, data dikirim ke Google Sheets. Status ada di pojok kanan atas Beranda dan Kasir.
- **Baru di 2.0.0:** tampilan baru sesuai DESIGN.md, **scan barang dengan kamera** (mengenali kemasan, bukan barcode), PIN admin **6 angka**, pembayaran Uang pas / Uang lebih (keypad di layar) / Bon, dan layar **Transaksi tersimpan** setelah setiap penjualan.

---

## Pembaruan dari 1.3.0 ke 2.0.0 (urutannya penting)

1. **Spreadsheet dulu.** Buka spreadsheet → **Ekstensi → Apps Script** → hapus isi editor → tempel seluruh isi `apps-script/Code.gs` yang baru → **Simpan**. Lalu **Terapkan → Kelola deployment → ✏️ Edit → Versi: Versi baru → Terapkan** (URL tetap sama).
2. **Atur ulang PIN.** Muat ulang spreadsheet, lalu menu **Jaya Tani Kasir → Atur PIN adm. dev (6 angka)** dan **Atur PIN adm. user (6 angka)**. PIN lama (4–8 angka) **tidak berlaku lagi**.
3. **(Opsional, gratis) AI pengenal barang.** Lihat bagian *Scan barang dengan kamera → AI online*.
4. **Unggah file aplikasi** ke GitHub (daftar file ada di pesan pembaruan / bagian *Isi folder*). Hapus file lama yang tidak dipakai lagi: `css/style.css`, `js/picker.js`, `js/screens/input.js`, `js/screens/item-form.js`, `js/screens/update.js`, `icons/logo-sinnu.png`.
5. Buka aplikasi di HP. Saat muncul **"Versi baru aplikasi sudah siap · Muat ulang"**, ketuk **Muat ulang**. Pastikan Beranda menulis **Versi 2.0.0**.
6. **Pengaturan → Kirim sekarang** agar HP menerima PIN baru.
7. Tambahkan **foto contoh** untuk barang yang sering dijual (bagian *Scan barang*).

---

## Isi folder

| File / folder | Fungsi |
|---|---|
| `index.html`, `sw.js`, `manifest.webmanifest`, `css/`, `js/`, `icons/` | Aplikasi. **Inilah yang diunggah ke hosting.** |
| `apps-script/Code.gs` | Penghubung ke Google Sheets. Ditempel ke Apps Script. |
| `DESIGN.md`, `docs/design/`, `.stylelintrc.json`, `CLAUDE.md` | Aturan dan rujukan desain. Tidak dipakai aplikasi; boleh ikut disimpan di GitHub. |
| `dev/` | Hanya untuk uji di komputer. Tidak perlu diunggah. |

---

## Langkah 1 — Buat spreadsheet & penghubungnya (pemasangan baru)

1. Buka **sheets.new** untuk membuat spreadsheet **baru**.
2. Klik menu **Ekstensi → Apps Script**.
3. Hapus semua isi editor, lalu tempel seluruh isi file `apps-script/Code.gs`. Klik **Simpan** 💾.
4. Pilih fungsi **`setup`**, lalu klik **Jalankan**. Izinkan aksesnya (bila muncul *"Google belum memverifikasi aplikasi ini"*, klik **Lanjutan → Buka … (tidak aman)** lalu **Izinkan**; ini wajar untuk skrip buatan sendiri).
5. Catat **Kunci API** dari *Log eksekusi*. Bisa dilihat lagi lewat menu **Jaya Tani Kasir → Tampilkan kunci API**.
6. **Terapkan → Deployment baru → Aplikasi web**. *Jalankan sebagai:* Saya. *Yang memiliki akses:* **Siapa saja**. Klik **Terapkan**.
7. Salin **URL Aplikasi web** (diawali `https://script.google.com/`, berakhiran `/exec`).
8. Atur PIN: menu **Jaya Tani Kasir → Atur PIN adm. dev (6 angka)** dan **adm. user (6 angka)**.

Sheet yang dibuat (baris tidak pernah dihapus; yang dibatalkan/dihapus lewat PIN hanya ditandai):

| Sheet | Isi |
|---|---|
| **Data Barang** | Satu baris per barang, termasuk stok terkini. Kolom *Dihapus Oleh* mencatat admin yang menghapus. |
| **Transaksi Harian** | Satu baris per barang terjual: harga yang dipakai, *harga normal*, total, uang diterima, kembalian, bon. |
| **Catatan Bon** | Satu baris per bon: atas nama, sisa, status *Belum lunas* / *Lunas* (dihitung otomatis). |
| **Pembayaran Bon** | Setiap pembayaran bon. Pembayaran satu pelanggan dibagi ke bon paling lama lebih dulu. |
| **Mutasi Stok** | Setiap perubahan stok. Koreksi stok mencatat *Oleh (admin)* dan *Alasan* (Salah hitung/Rusak/Hilang). |
| **Foto Barang** | Foto contoh untuk scan kamera (sidik gambar + gambar kecil). Diisi dari aplikasi, jangan diketik. |
| **Impor Barang** | Tempat menempel banyak barang sekaligus (lihat di bawah). |

> ⚠️ **Jangan ketik angka stok langsung di "Data Barang".** Ubah stok lewat menu **Update stok**. Harga dan nama boleh diedit langsung di "Data Barang" (kecuali kolom ID dan Stok).

### Input banyak barang sekaligus (Impor Barang)

1. Buka sheet **Impor Barang** (arahkan kursor ke judul kolom untuk melihat catatannya).
2. Tempel mulai baris 2, satu baris per barang. Barang berkemasan: isi *Kemasan* dan *Harga per Kemasan*; bila bisa diecer, isi *Harga Eceran* (+ *Jumlah Ecer per Kemasan* dan *Bentuk Ecer* bila berbeda dari Berat/Volume dan Satuan).
3. Menu **Jaya Tani Kasir → Proses Impor Barang**. Kolom *Status Impor*: **✓** masuk, **✗** perlu diperbaiki.
4. Di aplikasi: **Pengaturan → Kirim sekarang** (atau tunggu ±1 menit).

---

## Langkah 2 — Hosting dan pasang di HP

Aplikasi dibuka lewat alamat `https://` dari **GitHub Pages**. Setelah file diunggah ke branch utama repo, GitHub Pages menerbitkannya otomatis (lihat tab **Actions**, 1–3 menit).

**Salinan uji:** untuk mencoba versi baru tanpa mengganggu toko, unggah ke repo lain yang namanya **diakhiri `-uji`** (mis. `jaya-tani-kasir-uji`). Aplikasi di alamat `…-uji/` otomatis memakai penyimpanan sendiri, bertanda chip **Uji**, dan punya tombol **Hapus data uji di HP ini** di Pengaturan admin. Jangan menghapus "data situs" github.io di Chrome, karena itu ikut menghapus data aplikasi toko.

**Android (Chrome):** buka alamat aplikasi → menu **⋮** → **Instal aplikasi**.
**iPhone (Safari):** tombol **Bagikan** → **Tambahkan ke Layar Utama**.

Selalu buka lewat ikon di layar utama.

---

## Langkah 3 — Hubungkan ke spreadsheet

1. Buka **Pengaturan → Pengaturan admin**. Selama PIN admin belum diatur, halaman ini terbuka tanpa PIN (untuk pemasangan pertama). Setelah PIN diatur, halaman ini butuh PIN.
2. Isi **URL Web App** dan **Kunci API**, lalu ketuk **Simpan & tes koneksi**.
3. Untuk HP kedua, ulangi dengan URL dan kunci yang sama. Barang, stok, bon, dan foto contoh dari HP lain ikut masuk.

**Bila "Tidak bisa terhubung ke server" padahal internet menyala:** buka URL Web App di tab baru (yang benar menampilkan *"Penghubung aktif"*). Pastikan deployment *Yang memiliki akses: Siapa saja*, dan setiap kali kode ditempel ulang pilih **Versi baru** saat menerapkan.

---

## Menu aplikasi

| Menu | Yang dilakukan |
|---|---|
| **Kasir** | Cari barang per kata (mis. `aji 5`) **atau tekan tombol kamera** di kolom cari. Kartu barang: pilih **Eceran / Kemasan**, atur jumlah dengan − / + (atau ketik, boleh `1,5`), **Ubah harga** untuk harga khusus (harga normal tetap tercatat di Sheets), lalu **Tambah ke belanja**. Ketuk baris di daftar belanja untuk mengubah jumlah/harga, ✕ untuk menghapus. |
| **Cara bayar** | **Uang pas** (bawaan): Selesai langsung menyimpan. **Uang lebih**: ketik uang diterima dengan keypad di layar; kembalian langsung terlihat; bila uang kurang, tombol Selesai mati. **Bon**: isi nama pelanggan (nama lama muncul sebagai saran) dan uang yang dibayar sekarang, lalu **Simpan sebagai bon**. |
| **Transaksi tersimpan** | Muncul setelah setiap transaksi: ringkasan, pratinjau struk, **Cetak struk**, **Kirim ke WA**, **Transaksi baru**. |
| **Barang baru** | Nama, Ukuran (mis. `1 Liter`, `50 kg`), Jenis, **Dijual per** (Karung/Jerigen/Dus/Botol/Bungkus/Slop atau **+ Satuan lain**), harga, stok awal, **Bisa dibeli eceran?** (isi 1 kemasan, mis. `50 kg`, dan harga per eceran), serta **Foto untuk scan kamera**. |
| **Ubah data barang** | Cari lalu ketuk barang untuk mengubah datanya atau fotonya. Stok hampir habis (2 atau kurang) bertanda oranye. **Hapus barang** butuh PIN. |
| **Update stok** | **Barang masuk**: jumlah yang datang ditambahkan. **Koreksi**: isi jumlah sebenarnya di rak (kemasan + eceran), pilih alasan; butuh PIN admin. |
| **Riwayat transaksi** | Hari ini / Kemarin / Pilih tanggal. Ketuk kartu untuk rincian: **Cetak ulang**, **Kirim ke WA**, **Ubah 🔒**, **Batalkan 🔒**. |
| **Catatan bon** | Total belum lunas, dikelompokkan per pelanggan. **Bayar** membuka pilihan Lunasi / nominal cepat. **Ubah / hapus (PIN)**: ubah nama & no. HP, hapus pembayaran, hapus bon. |
| **Pengaturan** | Ukuran tulisan, printer struk, kirim ke Google Sheets, dan **Pengaturan admin 🔒** (koneksi Sheets, PIN, struk, scan barang, info HP). |

**Penulisan angka:** koma untuk desimal (`1,5`). Rupiah ditulis `Rp187.000`.

---

## Scan barang dengan kamera

Tombol kamera di kolom **Cari barang** (Kasir) mengenali barang dari **kemasannya** (bukan barcode).

**Cara pakai:** tekan tombol kamera → arahkan kemasan ke dalam kotak putih → tekan tombol bulat.
- Bila yakin, barang **langsung masuk kartu barang** di Kasir. Di kartu tertulis *"Dikenali dari foto. Bukan ini? …"* beserta calon lain; ketuk calon yang benar bila salah.
- Bila ragu, muncul daftar **1–3 calon** (paling mirip di atas). Ketuk yang benar, atau **Bukan ini · cari manual**, atau **Foto ulang**.
- Tidak ada kamera / izin ditolak: pakai **Galeri** untuk memilih foto.

**1. Pengenal di HP (gratis, offline).** Pengenal dari Google MediaPipe diunduh **sekali** (±14 MB) lalu tersimpan di HP. Sebaiknya unduh saat ada Wi-Fi: **Pengaturan admin → Scan barang → Siapkan pengenal untuk offline**.

**Foto contoh (wajib untuk pengenal di HP):** Ubah data barang → pilih barang → **Foto untuk scan kamera → Tambah foto**. Ambil **2–3 foto** kemasan dari depan, dari arah sedikit berbeda, di tempat yang terang. Maksimal 5 foto per barang. Foto ikut terkirim ke sheet *Foto Barang* dan dipakai juga oleh HP lain. Saat kasir memilih barang yang benar setelah scan yang ragu, foto itu otomatis disimpan sebagai contoh baru (aplikasi "belajar").

> Kemasan yang sangat mirip (mis. dua karung putih dengan tulisan berbeda) sering tertukar oleh pengenal di HP. Untuk barang seperti itu, aplikasi menampilkan daftar calon, bukan langsung memilih. AI online membantu membaca tulisannya.

**2. AI online (opsional, gratis dengan batas harian).** Bila pengenal di HP ragu dan ada internet, foto dikirim lewat spreadsheet ke **Google Gemini**, yang membaca merek dan tulisan di kemasan lalu mencocokkan dengan daftar barang.
1. Buka **aistudio.google.com** dengan akun Google toko → **Get API key → Create API key**. Salin kuncinya (jangan dibagikan ke siapa pun).
2. Di spreadsheet: menu **Jaya Tani Kasir → Atur AI pengenal barang (Gemini)** → tempel kunci → OK. Spreadsheet langsung mengetes kuncinya.
   Pertama kali, Google meminta **izin tambahan** (menghubungi layanan di luar Google Sheets). Pilih akun → **Lanjutan** → **Izinkan**, lalu jalankan menu itu sekali lagi.
3. Di aplikasi: **Pengaturan → Kirim sekarang**. Di Pengaturan admin, *AI online* menjadi **Aktif**.
- Model bawaan: `gemini-3.5-flash-lite` (gratis). Ganti lewat menu **Ganti model AI** bila Google mengubah daftar model gratisnya.
- Batas gratis berlaku per proyek Google (lihat di AI Studio). Bila habis, aplikasi memberi tahu dan kasir memilih manual.
- Kunci API hanya disimpan di spreadsheet (Script Properties), tidak pernah dikirim ke HP.
- Mematikan: menu yang sama, kosongkan kuncinya. Per HP bisa dimatikan di Pengaturan admin.

---

## Printer struk

Di **Pengaturan → Printer struk**: chip status (**Siap** / **Belum siap**), **Tes cetak**, dan **Ganti printer**.

- **Bluetooth langsung** (Android + Chrome, printer thermal Bluetooth LE/ESC-POS): Ganti printer → **Pilih printer** sekali. Setelah itu setiap Cetak struk langsung tercetak dan tersambung ulang sendiri.
  Agar diingat walau aplikasi ditutup penuh: di Chrome HP buka `chrome://flags`, aktifkan **Web Bluetooth new permissions backend**, Relaunch, lalu pilih printer sekali lagi.
- **Lewat RawBT** (hampir semua printer, Android): pasang RawBT dari Play Store, pilih printer di RawBT sekali, lalu di aplikasi pilih **Lewat RawBT**.
- iPhone tidak bisa mencetak langsung; gunakan **Kirim ke WA**.
- Nama toko, alamat, pesan, dan ukuran kertas (58/80 mm) diatur di **Pengaturan admin → Struk** (per HP).

---

## PIN admin (6 angka)

Ada dua PIN: **adm. dev** dan **adm. user**, diatur dari spreadsheet (menu *Atur PIN … (6 angka)*). Aplikasi hanya menyimpan sidik PIN, jadi PIN bisa diperiksa walau offline.

Butuh PIN: **Batalkan** dan **Ubah** transaksi, **Ubah / hapus bon**, **Koreksi stok**, **Hapus barang**, **Pengaturan admin**. Ganti PIN adm. user dari aplikasi hanya bisa oleh adm. dev.

Semua perubahan ber-PIN dicatat di Sheets bersama nama admin dan waktunya. Setelah 5 kali salah, aplikasi menunggu 1 menit. PIN lama (bukan 6 angka) tidak berlaku: atur ulang dari spreadsheet.

---

## Saat listrik / internet mati

- Semua menu tetap jalan; data masuk antrean di HP. Chip di Beranda menunjukkan mis. **Offline · 4 menunggu**.
- Begitu internet kembali, antrean dikirim otomatis, atau tekan **Pengaturan → Kirim sekarang**.
- Daftar belanja di Kasir tidak hilang walau aplikasi tertutup atau HP mati.
- Data yang terkirim dua kali tidak tercatat ganda. Penjualan dari beberapa HP yang offline tetap dijumlahkan benar.
- Scan kamera tetap jalan offline bila pengenal sudah pernah diunduh; AI online hanya dipakai saat ada internet.
- **Jangan hapus data situs** untuk alamat aplikasi sebelum semua data terkirim.

---

## Ukuran tulisan

**Pengaturan → Ukuran tulisan**: Normal, Besar (×1,12), Sangat besar (×1,25). Berlaku per HP; contohnya langsung terlihat.

---

## Memperbarui di kemudian hari

- **File aplikasi diubah:** naikkan `VERSION` di baris atas `sw.js`, lalu unggah ulang. Di HP muncul **Muat ulang**.
- **`Code.gs` diubah:** Apps Script → **Terapkan → Kelola deployment → ✏️ Edit → Versi: Versi baru → Terapkan**.
- **Tampilan diubah:** ikuti DESIGN.md. Periksa warna dengan `python dev/cek-warna.py` dan buka katalog komponen di `#/gaya`.

---

## Uji di komputer (opsional)

Di folder `jaya-tani-kasir` (butuh Python):

```bash
python -m http.server 5173
```

- `http://localhost:5173/?mock` — aplikasi dengan **spreadsheet tiruan** (kode `Code.gs` dijalankan di browser; Gemini juga tiruan).
- `http://localhost:5173/?mock&reset&demo=kasir` — mulai dari data contoh. Layar demo lain: `kasir-lebih`, `kasir-bon`, `selesai`, `riwayat`, `bon-bayar`, `barang-baru`, `ubah-barang`, `stok-koreksi`, `pengaturan`, `pin`, `admin`, `gaya`. PIN contoh: adm. dev `123456`, adm. user `654321`.

---

## Batasan

- Riwayat transaksi di aplikasi hanya dari HP itu sendiri; semua HP ada di sheet *Transaksi Harian*.
- Bila dua HP mengoreksi stok barang yang sama saat sama-sama offline, hasilnya gabungan kedua koreksi. Sebaiknya koreksi dari satu HP.
- Scan kamera mengenali kemasan dari foto contoh; barang yang kemasannya hampir sama tetap perlu dipilih kasir (atau dibantu AI online).
- Cetak Bluetooth langsung hanya Android + Chrome (atau lewat RawBT). Pengaturan struk dan printer per HP.
