# Jaya Tani Kasir

PWA kasir dan stok Toko Jaya Tani. HTML/CSS/JS biasa (ES module) tanpa framework dan tanpa proses build.
Data di HP (IndexedDB) lalu dikirim ke Google Sheets lewat Apps Script (`apps-script/Code.gs`).

- Uji lokal: buka `index.html?mock` (tiruan Apps Script di `dev/mock-backend.js`).
- Versi aplikasi: konstanta `VERSION` di `sw.js` (satu-satunya sumber; tampil di Beranda).
- Setiap file baru yang dipakai aplikasi wajib masuk daftar `ASSETS` di `sw.js`.

## Desain
@DESIGN.md
Sebelum mengubah tampilan apa pun, ikuti DESIGN.md.
Jangan menulis warna atau ukuran baru di luar css/tokens.css.
Mockup rujukan ada di docs/design/mockup dan docs/design/screenshot.
Periksa warna mentah dengan `python dev/cek-warna.py` (atau Stylelint bila Node.js tersedia).
Katalog komponen: buka `#/gaya` setelah mengubah tampilan.
