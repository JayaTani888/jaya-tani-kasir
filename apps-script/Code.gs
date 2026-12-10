/**
 * ==================================================================
 *  JAYA TANI KASIR — Penghubung Google Sheets (Google Apps Script)
 * ==================================================================
 *  Pasang di spreadsheet BARU (prototipe), bukan di database lama.
 *  Langkah lengkap ada di PANDUAN.md. Ringkasnya:
 *   1. Spreadsheet baru → Ekstensi → Apps Script → hapus isi editor,
 *      tempel seluruh file ini → Simpan.
 *   2. Pilih fungsi "setup" → Jalankan → izinkan akses → catat Kunci API.
 *   3. Terapkan → Deployment baru → Aplikasi web
 *      (Jalankan sebagai: Saya · Yang memiliki akses: Siapa saja).
 *   4. Masukkan URL Web App (berakhiran /exec) + Kunci API di menu
 *      Pengaturan aplikasi.
 *
 *  Catatan:
 *  - Kolom "Stok" di sheet "Data Barang" dihitung otomatis dari sheet
 *    "Mutasi Stok". Ubah stok lewat aplikasi, jangan diketik di sini.
 *  - Banyak barang sekaligus: ketik/tempel di sheet "Impor Barang", lalu
 *    menu Jaya Tani Kasir → Proses Impor Barang.
 *  - Harga/nama barang yang sudah ada boleh diubah langsung di "Data Barang"
 *    (jangan ubah kolom ID, Stok, dan Stok (angka)).
 *
 *  Versi 2.0.0:
 *  - PIN admin wajib TEPAT 6 angka. PIN lama (4–8 angka) tidak berlaku lagi:
 *    atur ulang lewat menu Jaya Tani Kasir → Atur PIN adm. dev / adm. user.
 *  - Sheet "Foto Barang": foto contoh untuk scan kamera (diisi dari aplikasi).
 *  - AI pengenal barang (opsional, gratis): menu Jaya Tani Kasir →
 *    Atur AI pengenal barang (Gemini), tempel kunci API dari Google AI Studio.
 * ==================================================================
 */

const DEFS = {
  barang: {
    name: 'Data Barang',
    cols: [
      ['id', 'ID', 'text'],
      ['tipe', 'Tipe Barang', 'text'],
      ['nama', 'Nama Barang', 'text'],
      ['berkemasan', 'Berkemasan Tetap', 'bool'],
      ['kemasan', 'Kemasan', 'text'],
      ['beratVolume', 'Berat/Volume', 'num'],
      ['satuan', 'Satuan', 'text'],
      ['hargaKemasan', 'Harga per Kemasan', 'money'],
      ['bisaEcer', 'Bisa Eceran', 'bool'],
      ['hargaEcer', 'Harga Eceran', 'money'],
      ['isiEcer', 'Jumlah Ecer per Kemasan', 'num'],
      ['bentukEcer', 'Bentuk Ecer', 'text'],
      ['harga', 'Harga per Ukuran', 'money'],
      ['ukuran', 'Ukuran', 'text'],
      ['stokTeks', 'Stok', 'text'],
      ['stok', 'Stok (angka)', 'num'],
      ['dihapus', 'Dihapus', 'bool'],
      ['updatedAt', 'Diperbarui', 'date'],
      ['deviceId', 'ID Perangkat', 'text'],
      ['dihapusOleh', 'Dihapus Oleh', 'text'],
    ],
  },
  trx: {
    name: 'Transaksi Harian',
    cols: [
      ['waktu', 'Waktu', 'date'],
      ['tanggal', 'Tanggal', 'text'],
      ['noTrx', 'No. Transaksi', 'text'],
      ['tipe', 'Tipe Barang', 'text'],
      ['nama', 'Nama Barang', 'text'],
      ['variant', 'Kemasan/Ukuran', 'text'],
      ['modeTeks', 'Dibeli per', 'text'],
      ['qty', 'Jumlah', 'num'],
      ['unit', 'Satuan', 'text'],
      ['price', 'Harga Satuan', 'money'],
      ['subtotal', 'Subtotal', 'money'],
      ['total', 'Total Transaksi', 'money'],
      ['bayar', 'Uang Diterima', 'money'],
      ['kembalian', 'Kembalian', 'money'],
      ['deviceCode', 'Perangkat', 'text'],
      ['trxId', 'ID Transaksi', 'text'],
      ['itemId', 'ID Barang', 'text'],
      ['priceNormal', 'Harga Normal', 'money'],
      ['bonNama', 'Bon Atas Nama', 'text'],
      ['sisaBon', 'Sisa Bon', 'money'],
      ['status', 'Status', 'text'],
      ['batalOleh', 'Dibatalkan Oleh', 'text'],
      ['batalWaktu', 'Waktu Batal', 'date'],
      ['batalAlasan', 'Alasan Batal', 'text'],
    ],
  },
  // Satu baris per bon (uang kurang saat belanja). Kolom Total Dibayar, Sisa,
  // Status, dan Lunas Pada dihitung otomatis dari sheet "Pembayaran Bon".
  bon: {
    name: 'Catatan Bon',
    cols: [
      ['waktu', 'Waktu', 'date'],
      ['noTrx', 'No. Transaksi', 'text'],
      ['nama', 'Atas Nama', 'text'],
      ['telp', 'No. Telp', 'text'],
      ['total', 'Total Belanja', 'money'],
      ['bayarAwal', 'Dibayar Saat Belanja', 'money'],
      ['dibayar', 'Total Dibayar', 'money'],
      ['sisa', 'Sisa Bon', 'money'],
      ['status', 'Status', 'text'],
      ['lunasPada', 'Lunas Pada', 'date'],
      ['deviceCode', 'Perangkat', 'text'],
      ['id', 'ID Bon', 'text'],
      ['trxId', 'ID Transaksi', 'text'],
      ['batalJenis', 'Keterangan Hapus', 'text'],
      ['batalOleh', 'Dihapus Oleh', 'text'],
      ['batalWaktu', 'Waktu Hapus', 'date'],
      ['ubahOleh', 'Diubah Oleh', 'text'],
    ],
  },
  bayarBon: {
    name: 'Pembayaran Bon',
    cols: [
      ['waktu', 'Waktu', 'date'],
      ['nama', 'Atas Nama', 'text'],
      ['noTrx', 'No. Transaksi', 'text'],
      ['jumlah', 'Jumlah Dibayar', 'money'],
      ['deviceCode', 'Perangkat', 'text'],
      ['id', 'ID Pembayaran', 'text'],
      ['bonId', 'ID Bon', 'text'],
      ['status', 'Status', 'text'],
      ['hapusOleh', 'Dihapus Oleh', 'text'],
      ['hapusWaktu', 'Waktu Hapus', 'date'],
    ],
  },
  mutasi: {
    name: 'Mutasi Stok',
    cols: [
      ['waktu', 'Waktu', 'date'],
      ['tipe', 'Tipe Barang', 'text'],
      ['nama', 'Nama Barang', 'text'],
      ['jenis', 'Jenis', 'text'],
      ['ket', 'Keterangan', 'text'],
      ['delta', 'Perubahan Stok', 'num'],
      ['satuanStok', 'Satuan Stok', 'text'],
      ['deviceCode', 'Perangkat', 'text'],
      ['id', 'ID Mutasi', 'text'],
      ['itemId', 'ID Barang', 'text'],
      ['trxId', 'ID Transaksi', 'text'],
      ['oleh', 'Oleh (admin)', 'text'],
      ['alasan', 'Alasan', 'text'],
    ],
  },
  // Foto contoh barang untuk scan kamera. "Sidik Gambar" = angka-angka dari pengenal gambar
  // di HP (bukan foto aslinya). Gambar Kecil = foto 96 px (teks base64). Jangan diketik manual.
  foto: {
    name: 'Foto Barang',
    cols: [
      ['waktu', 'Waktu', 'date'],
      ['nama', 'Nama Barang', 'text'],
      ['status', 'Status', 'text'],
      ['deviceCode', 'Perangkat', 'text'],
      ['id', 'ID Foto', 'text'],
      ['itemId', 'ID Barang', 'text'],
      ['model', 'Model Pengenal', 'text'],
      ['diubah', 'Diubah (server)', 'num'],
      ['emb', 'Sidik Gambar', 'text'],
      ['thumb', 'Gambar Kecil', 'text'],
    ],
  },
  // Tempat mengetik/menempel banyak barang sekaligus. Diproses lewat menu
  // Jaya Tani Kasir → Proses Impor Barang.
  impor: {
    name: 'Impor Barang',
    cols: [
      ['tipe', 'Tipe Barang', 'text', 'Wajib. Contoh: Beras, Pupuk, Minyak Goreng.'],
      ['nama', 'Nama Barang', 'text', 'Wajib. Contoh: Pandan Wangi.'],
      ['kemasan', 'Kemasan', 'text', 'Isi untuk barang BERKEMASAN (Karung, Botol, Jerigen, Sak…). Kosongkan bila barang dijual tanpa kemasan (isi kolom Ukuran saja).'],
      ['beratVolume', 'Berat/Volume', 'num', 'Opsional. Isi per kemasan, mis. 25 (untuk karung 25 kg).'],
      ['satuan', 'Satuan', 'text', 'Wajib bila Berat/Volume diisi: kg, gram, liter, ml…'],
      ['hargaKemasan', 'Harga per Kemasan', 'money', 'Wajib untuk barang berkemasan. Angka saja, mis. 325000.'],
      ['hargaEcer', 'Harga Eceran', 'money', 'Isi HANYA bila barang berkemasan ini juga bisa dijual eceran. Mis. 14000 (per kg).'],
      ['isiEcer', 'Jumlah Ecer per Kemasan', 'num', 'Untuk barang eceran. Mis. 25 (1 karung = 25 kg). Boleh dikosongkan bila sama dengan Berat/Volume.'],
      ['bentukEcer', 'Bentuk Ecer', 'text', 'Untuk barang eceran. Mis. kg, bungkus, butir. Boleh dikosongkan bila sama dengan Satuan.'],
      ['ukuran', 'Ukuran (tanpa kemasan)', 'text', 'Isi HANYA untuk barang tanpa kemasan tetap: kg, liter, meter… (Kosongkan kolom Kemasan.)'],
      ['harga', 'Harga per Ukuran', 'money', 'Wajib untuk barang tanpa kemasan. Mis. 12000 (per kg).'],
      ['stokAwal', 'Stok Awal', 'num', 'Opsional. Barang berkemasan: jumlah kemasan (mis. 9). Tanpa kemasan: jumlah dalam Ukuran (mis. 40,5).'],
      ['stokAwalEcer', 'Stok Awal Eceran', 'num', 'Opsional, untuk sisa kemasan yang sudah dibuka. Mis. Stok Awal 9 + Stok Awal Eceran 22 = 9 Karung + 22 kg.'],
      ['status', 'Status Impor', 'text', 'Diisi otomatis. ✓ = sudah masuk (tidak diproses lagi). ✗ = ada yang perlu diperbaiki; perbaiki lalu proses ulang.'],
    ],
  },
};

const FORMATS = { text: '@', bool: '@', money: '#,##0', date: 'dd/mm/yyyy hh:mm:ss' };
const JENIS = { jual: 'Penjualan', tambah: 'Tambah stok', koreksi: 'Koreksi stok', awal: 'Stok awal', batal: 'Batal transaksi' };
const PERAN = { dev: 'adm. dev', user: 'adm. user' };
const MODE = { kemasan: 'Kemasan', ecer: 'Eceran', ukuran: 'Tanpa kemasan' };
const ITEM_KEYS = ['id', 'tipe', 'nama', 'berkemasan', 'kemasan', 'beratVolume', 'satuan', 'hargaKemasan', 'bisaEcer',
  'hargaEcer', 'isiEcer', 'bentukEcer', 'harga', 'ukuran', 'dihapus', 'updatedAt', 'deviceId', 'dihapusOleh'];
const PIN_RE = /^\d{6}$/; // versi 2.0.0: PIN tepat 6 angka
const FOTO_PER_KIRIM = 150; // foto yang dikirim ke HP per sinkron (sisanya di sinkron berikutnya)
const AI_MODEL_BAWAAN = 'gemini-3.5-flash-lite';

// ------------------------------------------------------------------
// Menu & persiapan
// ------------------------------------------------------------------

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Jaya Tani Kasir')
    .addItem('Proses Impor Barang', 'prosesImpor')
    .addSeparator()
    .addItem('Atur PIN adm. dev (6 angka)', 'aturPinDev')
    .addItem('Atur PIN adm. user (6 angka)', 'aturPinUser')
    .addSeparator()
    .addItem('Atur AI pengenal barang (Gemini)', 'aturAi')
    .addItem('Ganti model AI', 'aturModelAi')
    .addSeparator()
    .addItem('Siapkan database', 'setup')
    .addItem('Tampilkan kunci API', 'tampilkanKunci')
    .addToUi();
}

// ------------------------------------------------------------------
// PIN admin (untuk membatalkan/mengubah transaksi dan bon dari aplikasi).
// Yang disimpan dan dikirim ke HP hanya "sidik" PIN (hash), bukan PIN-nya.
// Versi 2.0.0: PIN tepat 6 angka, disimpan di kunci baru (PIN6_*). PIN lama tidak dipakai lagi.
// ------------------------------------------------------------------

function aturPinDev() { aturPin_('dev'); }
function aturPinUser() { aturPin_('user'); }

function aturPin_(role) {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt('PIN ' + PERAN[role], 'Ketik PIN baru, tepat 6 angka:', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const pin = String(r.getResponseText() || '').trim();
  if (!PIN_RE.test(pin)) {
    ui.alert('PIN harus tepat 6 angka (contoh: 482915). PIN tidak diubah.');
    return;
  }
  setPin_(role, pin);
  ui.alert('PIN ' + PERAN[role] + ' tersimpan.\n\nAplikasi menerimanya saat sinkron berikutnya (buka aplikasi → Pengaturan → Kirim sekarang).');
}

function pinSalt_() {
  const p = PropertiesService.getScriptProperties();
  let s = p.getProperty('PIN_SALT');
  if (!s) {
    s = Utilities.getUuid().replace(/-/g, '');
    p.setProperty('PIN_SALT', s);
  }
  return s;
}

/** SHA-256 dari "salt|peran|pin" dalam heksadesimal (sama persis dengan aplikasi). */
function pinHash_(role, pin) {
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, pinSalt_() + '|' + role + '|' + pin, Utilities.Charset.UTF_8);
  return bytes.map(function (b) { return ('0' + ((b + 256) % 256).toString(16)).slice(-2); }).join('');
}

function setPin_(role, pin) {
  if (!PIN_RE.test(String(pin))) throw new Error('PIN harus tepat 6 angka');
  PropertiesService.getScriptProperties().setProperty('PIN6_' + role.toUpperCase(), pinHash_(role, pin));
}

function pinInfo_() {
  const p = PropertiesService.getScriptProperties();
  return { salt: pinSalt_(), dev: p.getProperty('PIN6_DEV') || null, user: p.getProperty('PIN6_USER') || null };
}

// ------------------------------------------------------------------
// AI pengenal barang (Google Gemini, opsional). Dipakai aplikasi bila pengenal di HP
// tidak yakin. Kunci API disimpan di Script Properties, tidak pernah dikirim ke HP.
// ------------------------------------------------------------------

function aturAi() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt('AI pengenal barang (Gemini)',
    'Tempel kunci API dari Google AI Studio (aistudio.google.com → Get API key).\nKosongkan lalu OK untuk mematikan AI online.',
    ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const key = String(r.getResponseText() || '').trim();
  const p = PropertiesService.getScriptProperties();
  if (!key) {
    p.setProperty('GEMINI_API_KEY', '');
    ui.alert('AI online dimatikan. Scan kamera tetap jalan memakai foto contoh di HP.');
    return;
  }
  p.setProperty('GEMINI_API_KEY', key);
  const tes = tesAi_();
  ui.alert(tes.ok
    ? 'AI online aktif (model ' + aiModel_() + ').\n\nAplikasi menerimanya saat sinkron berikutnya.'
    : 'Kunci tersimpan, tetapi tes ke Gemini gagal:\n' + tes.error + '\n\nPeriksa kuncinya lalu atur ulang.');
}

function aturModelAi() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt('Model AI', 'Model sekarang: ' + aiModel_() + '\nKetik nama model lain (kosongkan untuk kembali ke ' + AI_MODEL_BAWAAN + '):', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  PropertiesService.getScriptProperties().setProperty('GEMINI_MODEL', String(r.getResponseText() || '').trim());
  ui.alert('Model AI: ' + aiModel_());
}

function aiKey_() { return PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY') || ''; }
function aiModel_() { return PropertiesService.getScriptProperties().getProperty('GEMINI_MODEL') || AI_MODEL_BAWAAN; }
function aiInfo_() { return { aktif: !!aiKey_(), model: aiModel_() }; }

const AI_SCHEMA = { type: 'object', properties: { ids: { type: 'array', items: { type: 'string' } }, terbaca: { type: 'string' } }, required: ['ids'] };
const AI_SCHEMA_LAMA = { type: 'OBJECT', properties: { ids: { type: 'ARRAY', items: { type: 'STRING' } }, terbaca: { type: 'STRING' } }, required: ['ids'] };

/** Panggil Gemini. Mencoba format jawaban JSON terbaru, lalu format lama, lalu tanpa skema. */
function panggilGemini_(parts) {
  const url = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(aiModel_()) + ':generateContent';
  const configs = [
    { temperature: 0, maxOutputTokens: 300, responseFormat: { text: { mimeType: 'APPLICATION_JSON', schema: AI_SCHEMA } } },
    { temperature: 0, maxOutputTokens: 300, responseMimeType: 'application/json', responseSchema: AI_SCHEMA_LAMA },
    { temperature: 0, maxOutputTokens: 300 },
  ];
  let last = '';
  for (let i = 0; i < configs.length; i++) {
    const res = UrlFetchApp.fetch(url, {
      method: 'post',
      contentType: 'application/json',
      headers: { 'x-goog-api-key': aiKey_() },
      payload: JSON.stringify({ contents: [{ role: 'user', parts: parts }], generationConfig: configs[i] }),
      muteHttpExceptions: true,
    });
    const code = res.getResponseCode();
    const body = res.getContentText();
    if (code === 200) {
      const j = JSON.parse(body);
      const c = j.candidates && j.candidates[0];
      const text = c && c.content && c.content.parts ? c.content.parts.map(function (p) { return p.text || ''; }).join('') : '';
      return bacaJson_(text);
    }
    if (code === 429) throw new Error('Batas pemakaian AI gratis sedang habis. Coba lagi nanti, atau pilih barangnya manual.');
    if (code === 401 || code === 403) throw new Error('Kunci API Gemini ditolak. Atur ulang lewat menu Atur AI pengenal barang.');
    if (code === 404) throw new Error('Model AI "' + aiModel_() + '" tidak ditemukan. Ganti lewat menu Ganti model AI.');
    last = 'HTTP ' + code + ': ' + body.slice(0, 200);
    if (code !== 400) break; // 400 = format permintaan tidak dikenal → coba format berikutnya
  }
  throw new Error('AI online gagal (' + last + ')');
}

function bacaJson_(text) {
  const t = String(text || '').replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
  try {
    return JSON.parse(t);
  } catch (e) {
    const m = t.match(/\{[\s\S]*\}/);
    if (m) return JSON.parse(m[0]);
    throw new Error('Jawaban AI tidak terbaca');
  }
}

function tesAi_() {
  try {
    panggilGemini_([{ text: 'Balas JSON {"ids":[],"terbaca":"ok"}' }]);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: String(e.message || e) };
  }
}

/** Aksi 'kenali': foto kemasan (JPEG base64) → ID barang yang paling cocok (maks. 3). */
function kenali_(req) {
  if (!aiKey_()) throw new Error('AI online belum diatur di spreadsheet');
  const image = String(req.image || '');
  if (!image || image.length > 2000000) throw new Error('Foto tidak valid');
  const B = readTable_(table_(DEFS.barang));
  const daftar = B.rows.filter(function (r) { return r.id && !r.dihapus; });
  if (!daftar.length) return { ok: true, ids: [], terbaca: '' };
  // Nomor urut (bukan ID panjang) supaya pesan ke AI lebih pendek.
  const baris = daftar.map(function (r, i) { return (i + 1) + ' | ' + namaTampil_(r) + ' | ' + (r.tipe || '-'); });
  const prompt = [
    'Kamu membantu kasir toko pertanian mengenali barang dari foto kemasannya.',
    'Daftar barang di toko (nomor | nama dan ukuran | jenis):',
    baris.join('\n'),
    '',
    'Lihat fotonya. Pilih nomor barang yang paling cocok dari daftar, paling banyak 3, yang paling mungkin di urutan pertama.',
    'Perhatikan merek, tulisan, ukuran (mis. 1 Liter berbeda dengan 500 ml), dan warna kemasan.',
    'Bila tidak ada yang cocok, kembalikan ids kosong. Isi "terbaca" dengan merek atau tulisan utama di kemasan (singkat).',
    'Jawab hanya JSON: {"ids": ["nomor", ...], "terbaca": "..."}',
  ].join('\n');
  const j = panggilGemini_([{ inline_data: { mime_type: 'image/jpeg', data: image } }, { text: prompt }]);
  const ids = [];
  (Array.isArray(j.ids) ? j.ids : []).forEach(function (x) {
    const n = parseInt(String(x).replace(/\D/g, ''), 10);
    const r = daftar[n - 1];
    if (r && ids.indexOf(r.id) < 0 && ids.length < 3) ids.push(r.id);
  });
  return { ok: true, ids: ids, terbaca: String(j.terbaca || '').slice(0, 80) };
}

/** "AJI BASS 1 Liter" (sama dengan nama di aplikasi). */
function namaTampil_(r) {
  if (r.berkemasan && r.beratVolume) return r.nama + ' ' + fmtNum_(r.beratVolume) + (r.satuan ? ' ' + r.satuan : '') + (r.kemasan ? ' (' + r.kemasan + ')' : '');
  return r.nama + (r.berkemasan ? (r.kemasan ? ' (' + r.kemasan + ')' : '') : ' (per ' + (r.ukuran || '-') + ')');
}

/** Membuat sheet "Data Barang", "Transaksi Harian", "Mutasi Stok" dan Kunci API. */
function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(DEFS).forEach(function (k) { table_(DEFS[k]); });
  catatanImpor_();
  const ours = Object.keys(DEFS).map(function (k) { return DEFS[k].name; });
  ss.getSheets().forEach(function (sh) {
    if (ours.indexOf(sh.getName()) < 0 && sh.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(sh);
  });
  const key = getOrCreateKey_();
  const msg = 'Database Jaya Tani Kasir siap.\n\nKunci API:\n' + key + '\n\nSalin kunci ini ke menu Pengaturan di aplikasi.';
  Logger.log(msg);
  try { SpreadsheetApp.getUi().alert(msg); } catch (e) { /* dijalankan dari editor: lihat Log eksekusi */ }
  return key;
}

function tampilkanKunci() {
  const key = getOrCreateKey_();
  try { SpreadsheetApp.getUi().alert('Kunci API Jaya Tani Kasir:\n\n' + key); } catch (e) { Logger.log('Kunci API: ' + key); }
}

function getOrCreateKey_() {
  const p = PropertiesService.getScriptProperties();
  let k = p.getProperty('API_KEY');
  if (!k) {
    k = Utilities.getUuid().replace(/-/g, '').slice(0, 24);
    p.setProperty('API_KEY', k);
  }
  return k;
}

// ------------------------------------------------------------------
// Web App
// ------------------------------------------------------------------

function doGet() {
  return json_({ ok: true, app: 'Jaya Tani Kasir', pesan: 'Penghubung aktif. Gunakan lewat aplikasi Jaya Tani Kasir.' });
}

function doPost(e) {
  let out;
  try {
    const req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    checkKey_(req.key);
    if (req.action === 'ping') out = { ok: true, nama: SpreadsheetApp.getActiveSpreadsheet().getName(), serverTime: Date.now(), versi: '2.0.0' };
    else if (req.action === 'sync') out = sync_(req);
    else if (req.action === 'kenali') out = kenali_(req);
    else throw new Error('Aksi tidak dikenal: ' + req.action);
  } catch (err) {
    out = { ok: false, error: String((err && err.message) || err) };
  }
  return json_(out);
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function checkKey_(k) {
  const key = PropertiesService.getScriptProperties().getProperty('API_KEY');
  if (!key) throw new Error('Database belum disiapkan. Jalankan fungsi "setup" di Apps Script.');
  if (!k || String(k).trim() !== key) throw new Error('Kunci API salah.');
}

/**
 * Terima antrean perubahan dari aplikasi lalu kembalikan data barang terbaru.
 * Aman diulang: data yang sudah pernah diterima (ID sama) tidak dicatat dua kali.
 */
function sync_(req) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const tB = table_(DEFS.barang);
    const tT = table_(DEFS.trx);
    const tM = table_(DEFS.mutasi);

    const B = readTable_(tB);
    const byId = {};
    B.rows.forEach(function (r, i) { if (r.id) byId[r.id] = i; });

    const tBon = table_(DEFS.bon);
    const tPay = table_(DEFS.bayarBon);

    const mut = readColumns_(tM, ['id', 'itemId', 'delta']);
    const mutIds = new Set(mut.map(function (m) { return m.id; }));
    const trxIds = new Set(readColumns_(tT, ['trxId']).map(function (r) { return r.trxId; }));
    const bonIds = new Set(readColumns_(tBon, ['id']).map(function (r) { return r.id; }));
    const pays = readColumns_(tPay, ['id', 'bonId', 'jumlah', 'waktu']);
    const payIds = new Set(pays.map(function (p) { return p.id; }));

    const tF = table_(DEFS.foto);
    const fotoCols = readColumns_(tF, ['id', 'status', 'diubah']);
    const fotoIdx = {};
    fotoCols.forEach(function (f, i) { if (f.id) fotoIdx[f.id] = i; });
    const newFoto = [];
    const hapusFotoIds = [];
    const now = Date.now();

    const newMut = [];
    const newTrx = [];
    const newBon = [];
    const newPay = [];
    const adminOps = [];
    const applied = [];
    let changed = false;

    (req.ops || []).forEach(function (op) {
      const d = op.data || {};
      if (op.type === 'item') {
        if (!d.id) throw new Error('Data barang tanpa ID');
        const clean = pickItem_(d);
        const i = byId[d.id];
        if (i === undefined) {
          B.rows.push(clean);
          B.raw.push(null);
          byId[d.id] = B.rows.length - 1;
          changed = true;
        } else if (!(Number(B.rows[i].updatedAt) > Number(d.updatedAt))) {
          clean.stok = B.rows[i].stok;
          clean.stokTeks = B.rows[i].stokTeks;
          B.rows[i] = clean;
          changed = true;
        }
      } else if (op.type === 'mutasi') {
        if (d.id && !mutIds.has(d.id)) {
          mutIds.add(d.id);
          newMut.push(Object.assign({}, d, { jenis: JENIS[d.jenis] || d.jenis }));
          mut.push({ id: d.id, itemId: d.itemId, delta: Number(d.delta) || 0 });
        }
      } else if (op.type === 'transaksi') {
        const bon = d.bon && d.bon.id ? d.bon : null;
        if (d.id && !trxIds.has(d.id)) {
          trxIds.add(d.id);
          (d.lines || []).forEach(function (l) {
            newTrx.push({
              waktu: d.waktu, tanggal: d.tanggal, noTrx: d.noTrx, tipe: l.tipe, nama: l.nama, variant: l.variant,
              modeTeks: MODE[l.mode] || l.mode, qty: l.qty, unit: l.unit, price: l.price, subtotal: l.subtotal,
              total: d.total, bayar: d.bayar, kembalian: d.kembalian, deviceCode: d.deviceCode, trxId: d.id, itemId: l.itemId,
              priceNormal: l.priceNormal == null ? l.price : l.priceNormal,
              bonNama: bon ? bon.nama : '', sisaBon: bon ? bon.sisa : null,
            });
          });
        }
        if (bon && !bonIds.has(bon.id)) {
          bonIds.add(bon.id);
          const awal = Number(d.bayar) || 0;
          newBon.push({
            waktu: d.waktu, noTrx: d.noTrx, nama: bon.nama, telp: bon.telp || '', total: d.total, bayarAwal: awal,
            dibayar: awal, sisa: Math.max(0, (Number(d.total) || 0) - awal), status: 'Belum lunas', lunasPada: null,
            deviceCode: d.deviceCode, id: bon.id, trxId: d.id,
          });
        }
      } else if (op.type === 'bayarBon') {
        if (d.id && !payIds.has(d.id)) {
          payIds.add(d.id);
          newPay.push({ waktu: d.waktu, nama: d.nama, noTrx: d.noTrx, jumlah: d.jumlah, deviceCode: d.deviceCode, id: d.id, bonId: d.bonId });
          pays.push({ id: d.id, bonId: d.bonId, jumlah: Number(d.jumlah) || 0, waktu: d.waktu });
        }
      } else if (op.type === 'batalTrx' || op.type === 'hapusBon' || op.type === 'ubahBon' || op.type === 'hapusBayarBon') {
        adminOps.push({ type: op.type, d: d });
      } else if (op.type === 'setPin') {
        // Hanya adm. dev yang boleh mengganti PIN adm. user.
        if (d.role === 'user' && PIN_RE.test(String(d.pin || '')) && pinInfo_().dev && pinHash_('dev', String(d.devPin || '')) === pinInfo_().dev) {
          setPin_('user', String(d.pin));
        }
      } else if (op.type === 'foto') {
        if (d.id && d.itemId && d.emb && fotoIdx[d.id] === undefined && !newFoto.some(function (f) { return f.id === d.id; })) {
          newFoto.push({
            waktu: d.waktu, nama: d.nama, status: 'Aktif', deviceCode: d.deviceCode, id: d.id, itemId: d.itemId,
            model: d.model, diubah: now, emb: String(d.emb).slice(0, 20000), thumb: String(d.thumb || '').slice(0, 45000),
          });
        }
      } else if (op.type === 'hapusFoto') {
        if (d.id) {
          const j = newFoto.findIndex(function (f) { return f.id === d.id; });
          if (j >= 0) newFoto.splice(j, 1);
          else hapusFotoIds.push(d.id);
        }
      } else {
        throw new Error('Jenis data tidak dikenal: ' + op.type);
      }
      applied.push(op.opId);
    });

    appendRows_(tM, newMut);
    appendRows_(tT, newTrx);

    // Hitung ulang stok semua barang dari Mutasi Stok.
    const sums = {};
    mut.forEach(function (m) { if (m.itemId) sums[m.itemId] = (sums[m.itemId] || 0) + (Number(m.delta) || 0); });
    B.rows.forEach(function (r) {
      const s = round_(sums[r.id] || 0, 6);
      const t = stokText_(r, s);
      if (r.stok !== s || r.stokTeks !== t) {
        r.stok = s;
        r.stokTeks = t;
        changed = true;
      }
    });
    if (changed) writeTable_(tB, B);

    appendRows_(tBon, newBon);
    appendRows_(tPay, newPay);
    if (adminOps.length) applyAdmin_(adminOps, tT, tBon, tPay);
    const bons = recomputeBon_(tBon, readColumns_(tPay, ['id', 'bonId', 'jumlah', 'waktu', 'status', 'deviceCode']));

    // Foto barang: tandai yang dihapus, tambah yang baru, lalu kirim yang berubah sejak sinkron terakhir HP ini.
    hapusFotoIds.forEach(function (id) {
      const i = fotoIdx[id];
      if (i === undefined || fotoCols[i].status === 'Dihapus') return;
      tF.sh.getRange(i + 2, tF.hm.status + 1).setValues([['Dihapus']]);
      tF.sh.getRange(i + 2, tF.hm.diubah + 1).setValues([[now]]);
      fotoCols[i].status = 'Dihapus';
      fotoCols[i].diubah = now;
    });
    appendRows_(tF, newFoto);
    newFoto.forEach(function (f) { fotoCols.push({ id: f.id, status: 'Aktif', diubah: now }); });
    const foto = fotoSejak_(tF, fotoCols, Number(req.fotoSince) || 0, now);

    return {
      ok: true,
      applied: applied,
      items: B.rows.filter(function (r) { return r.id; }).map(publicItem_),
      bons: bons,
      pins: pinInfo_(),
      ai: aiInfo_(),
      fotos: foto.fotos,
      fotoHapus: foto.hapus,
      fotoNow: foto.now,
      fotoLagi: foto.lagi,
      serverTime: Date.now(),
    };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Foto yang berubah setelah `since` (waktu server). Foto aktif dikirim lengkap (paling banyak
 * FOTO_PER_KIRIM per sinkron, sisanya di sinkron berikutnya), foto yang dihapus hanya ID-nya.
 */
function fotoSejak_(tF, cols, since, now) {
  const aktif = [];
  const hapus = [];
  cols.forEach(function (f, i) {
    if (!f.id || !(Number(f.diubah) > since)) return;
    if (f.status === 'Dihapus') hapus.push(f.id);
    else aktif.push({ i: i, diubah: Number(f.diubah) });
  });
  aktif.sort(function (a, b) { return a.diubah - b.diubah || a.i - b.i; });
  const kirim = aktif.slice(0, FOTO_PER_KIRIM);
  const lagi = aktif.length > kirim.length;
  const fotos = [];
  if (kirim.length) {
    const lo = Math.min.apply(null, kirim.map(function (x) { return x.i; }));
    const hi = Math.max.apply(null, kirim.map(function (x) { return x.i; }));
    const raw = tF.sh.getRange(lo + 2, 1, hi - lo + 1, tF.width).getValues();
    kirim.forEach(function (x) {
      const r = rowToObj_(raw[x.i - lo], tF);
      fotos.push({ id: r.id, itemId: r.itemId, nama: r.nama, emb: r.emb, thumb: r.thumb, model: r.model, waktu: r.waktu, deviceCode: r.deviceCode });
    });
  }
  // Bila masih ada sisa, lanjutkan dari foto terakhir yang terkirim (foto dengan waktu sama ikut terkirim ulang, aman).
  return { fotos: fotos, hapus: hapus, lagi: lagi, now: lagi ? kirim[kirim.length - 1].diubah - 1 : now };
}

/**
 * Perubahan oleh admin (dengan PIN di aplikasi). Baris tidak dihapus dari sheet,
 * tetapi ditandai (Dibatalkan / Dihapus) beserta siapa dan kapan.
 */
function applyAdmin_(ops, tT, tBon, tPay) {
  const T = readTable_(tT);
  const BB = readTable_(tBon);
  const P = readTable_(tPay);
  let cT = false;
  let cB = false;
  let cP = false;
  const oleh = function (d) { return PERAN[d.by] || String(d.by || 'admin'); };
  ops.forEach(function (o) {
    const d = o.d;
    const waktu = Number(d.waktu) || Date.now();
    if (o.type === 'batalTrx') {
      T.rows.forEach(function (r) {
        if (r.trxId === d.trxId && r.status !== 'Dibatalkan') {
          r.status = 'Dibatalkan'; r.batalOleh = oleh(d); r.batalWaktu = waktu; r.batalAlasan = d.alasan || '';
          cT = true;
        }
      });
      BB.rows.forEach(function (r) {
        if (r.trxId === d.trxId && !r.batalOleh) {
          r.batalJenis = 'Transaksi dibatalkan'; r.batalOleh = oleh(d); r.batalWaktu = waktu;
          cB = true;
        }
      });
    } else if (o.type === 'hapusBon') {
      BB.rows.forEach(function (r) {
        if (r.id === d.bonId && !r.batalOleh) {
          r.batalJenis = 'Bon dihapus' + (d.alasan ? ' (' + d.alasan + ')' : ''); r.batalOleh = oleh(d); r.batalWaktu = waktu;
          cB = true;
        }
      });
    } else if (o.type === 'ubahBon') {
      BB.rows.forEach(function (r) {
        if (r.id === d.bonId) {
          r.nama = d.nama || r.nama;
          r.telp = d.telp == null ? r.telp : d.telp;
          r.ubahOleh = oleh(d) + ', ' + Utilities.formatDate(new Date(waktu), Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm');
          cB = true;
        }
      });
    } else if (o.type === 'hapusBayarBon') {
      P.rows.forEach(function (r) {
        if (r.id === d.payId && r.status !== 'Dihapus') {
          r.status = 'Dihapus'; r.hapusOleh = oleh(d); r.hapusWaktu = waktu;
          cP = true;
        }
      });
    }
  });
  if (cT) writeTable_(tT, T);
  if (cB) writeTable_(tBon, BB);
  if (cP) writeTable_(tPay, P);
}

/**
 * Hitung ulang Total Dibayar, Sisa, Status, dan Lunas Pada setiap bon dari
 * "Pembayaran Bon". Kembalikan bon yang belum lunas + yang lunas ≤ 30 hari lalu.
 */
function recomputeBon_(tBon, pays) {
  const BB = readTable_(tBon);
  const paid = {};
  const last = {};
  const list = {};
  pays.forEach(function (p) {
    if (!p.bonId || String(p.status) === 'Dihapus') return;
    paid[p.bonId] = (paid[p.bonId] || 0) + (Number(p.jumlah) || 0);
    last[p.bonId] = Math.max(last[p.bonId] || 0, Number(p.waktu) || 0);
    (list[p.bonId] = list[p.bonId] || []).push({ id: p.id, jumlah: Number(p.jumlah) || 0, waktu: p.waktu, deviceCode: p.deviceCode || '' });
  });
  let changed = false;
  BB.rows.forEach(function (r) {
    if (!r.id) return;
    if (r.batalOleh) {
      // Bon dihapus / transaksinya dibatalkan: tidak dihitung lagi.
      const st = r.batalJenis && r.batalJenis.indexOf('Transaksi') === 0 ? 'Dibatalkan' : 'Dihapus';
      if (r.status !== st || r.sisa !== 0) {
        r.status = st;
        r.sisa = 0;
        changed = true;
      }
      return;
    }
    const dib = (Number(r.bayarAwal) || 0) + (paid[r.id] || 0);
    const sisa = Math.max(0, (Number(r.total) || 0) - dib);
    const st = sisa <= 0 ? 'Lunas' : 'Belum lunas';
    const lp = sisa <= 0 ? r.lunasPada || last[r.id] || r.waktu || null : null;
    if (r.dibayar !== dib || r.sisa !== sisa || r.status !== st || (r.lunasPada || null) !== lp) {
      r.dibayar = dib;
      r.sisa = sisa;
      r.status = st;
      r.lunasPada = lp;
      changed = true;
    }
  });
  if (changed) writeTable_(tBon, BB);
  const batas = Date.now() - 30 * 24 * 3600 * 1000;
  return BB.rows
    .filter(function (r) { return r.id && !r.batalOleh && (r.status !== 'Lunas' || (r.lunasPada && r.lunasPada >= batas)); })
    .map(function (r) {
      return {
        id: r.id, trxId: r.trxId, noTrx: r.noTrx, waktu: r.waktu, nama: r.nama, telp: r.telp,
        total: r.total, bayarAwal: Number(r.bayarAwal) || 0, dibayar: r.dibayar, sisa: r.sisa, lunasPada: r.lunasPada,
        bayar: list[r.id] || [],
      };
    });
}

// ------------------------------------------------------------------
// Impor barang langsung dari spreadsheet
// ------------------------------------------------------------------

/** Menu: Jaya Tani Kasir → Proses Impor Barang. */
function prosesImpor() {
  const r = imporBarang_();
  let msg;
  if (!r.masuk && !r.gagal) {
    msg = 'Tidak ada baris baru untuk diimpor.\n\nKetik/tempel data barang di sheet "Impor Barang" (mulai baris 2), lalu jalankan menu ini lagi.';
  } else {
    msg = r.masuk + ' barang berhasil masuk ke "Data Barang".';
    if (r.gagal) msg += '\n' + r.gagal + ' baris belum bisa masuk — lihat kolom "Status Impor" (tanda ✗), perbaiki, lalu proses ulang.';
    msg += '\n\nBuka aplikasi dan tekan "Sinkron sekarang" (atau tunggu ±1 menit) agar barang muncul di HP.';
  }
  try { SpreadsheetApp.getUi().alert(msg); } catch (e) { Logger.log(msg); }
  return r;
}

function catatanImpor_() {
  const t = table_(DEFS.impor);
  t.def.cols.forEach(function (c) { t.sh.getRange(1, t.hm[c[0]] + 1).setNote(c[3] || ''); });
}

function imporBarang_() {
  const res = { masuk: 0, gagal: 0 };
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const tI = table_(DEFS.impor);
    const last = tI.sh.getLastRow();
    if (last < 2) return res;
    const tB = table_(DEFS.barang);
    const tM = table_(DEFS.mutasi);
    const raw = tI.sh.getRange(2, 1, last - 1, tI.width).getValues();
    const sc = tI.hm.status;

    const taken = {};
    readTable_(tB).rows.forEach(function (r) { if (r.id && !r.dihapus) taken[dupKey_(r)] = true; });

    const now = Date.now();
    const stamp = Utilities.formatDate(new Date(now), Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm');
    const newItems = [];
    const newMut = [];
    const status = [];
    const colors = [];

    raw.forEach(function (v) {
      const get = function (k) { return v[tI.hm[k]]; };
      const st = str_(v[sc]);
      const filled = tI.def.cols.some(function (c) { return c[0] !== 'status' && str_(get(c[0])) !== ''; });
      if (!filled) {
        status.push(['']);
        colors.push([null]);
        return;
      }
      if (st.charAt(0) === '✓') {
        status.push([v[sc]]);
        colors.push(['#d9ead3']);
        return;
      }
      const p = parseImpor_(get);
      if (!p.error && taken[dupKey_(p.item)]) p.error = 'Barang dengan tipe, nama, dan kemasan yang sama sudah ada';
      if (p.error) {
        status.push(['✗ ' + p.error]);
        colors.push(['#f4cccc']);
        res.gagal++;
        return;
      }
      const it = p.item;
      taken[dupKey_(it)] = true;
      it.id = Utilities.getUuid();
      it.dihapus = false;
      it.updatedAt = now;
      it.deviceId = 'spreadsheet';
      newItems.push(it);
      if (p.stok) {
        newMut.push({
          id: Utilities.getUuid(), waktu: now, itemId: it.id, tipe: it.tipe, nama: fullName_(it), jenis: JENIS.awal,
          ket: 'Impor dari spreadsheet', delta: round_(p.stok, 6), satuanStok: (it.berkemasan ? it.kemasan : it.ukuran) || '',
          deviceCode: 'SHEET', trxId: '',
        });
      }
      status.push(['✓ Masuk ' + stamp]);
      colors.push(['#d9ead3']);
      res.masuk++;
    });

    appendRows_(tB, newItems);
    appendRows_(tM, newMut);
    const rg = tI.sh.getRange(2, sc + 1, status.length, 1);
    rg.setNumberFormat('@').setValues(status);
    rg.setBackgrounds(colors);
  } finally {
    lock.releaseLock();
  }
  if (res.masuk) sync_({ ops: [] }); // hitung kolom Stok di "Data Barang"
  return res;
}

const IMPOR_NUM = ['beratVolume', 'hargaKemasan', 'hargaEcer', 'isiEcer', 'harga', 'stokAwal', 'stokAwalEcer'];

/** Ubah satu baris "Impor Barang" menjadi data barang. Hasil: { item, stok } atau { error }. */
function parseImpor_(get) {
  const label = function (k) {
    for (let i = 0; i < DEFS.impor.cols.length; i++) if (DEFS.impor.cols[i][0] === k) return DEFS.impor.cols[i][1];
    return k;
  };
  const fail = function (msg) { return { error: msg }; };
  const n = {};
  const bad = [];
  IMPOR_NUM.forEach(function (k) {
    n[k] = num_(get(k));
    if (typeof n[k] === 'number' && isNaN(n[k])) bad.push(label(k));
  });
  if (bad.length) return fail('Angka tidak dikenali di kolom ' + bad.join(', '));

  const tipe = str_(get('tipe'));
  const nama = str_(get('nama'));
  const kemasan = str_(get('kemasan'));
  const ukuran = str_(get('ukuran'));
  if (!tipe) return fail('Tipe Barang wajib diisi');
  if (!nama) return fail('Nama Barang wajib diisi');
  if (kemasan && ukuran) return fail('Isi Kemasan (barang berkemasan) ATAU Ukuran (tanpa kemasan), jangan keduanya');
  if (!kemasan && !ukuran) return fail('Isi kolom Kemasan (barang berkemasan) atau Ukuran (tanpa kemasan)');

  const it = {
    tipe: tipe, nama: nama, berkemasan: !!kemasan, kemasan: null, beratVolume: null, satuan: null, hargaKemasan: null,
    bisaEcer: false, hargaEcer: null, isiEcer: null, bentukEcer: null, harga: null, ukuran: null,
  };
  let stok = n.stokAwal || 0;
  if (kemasan) {
    it.kemasan = kemasan;
    if (!(n.hargaKemasan > 0)) return fail('Harga per Kemasan wajib diisi');
    it.hargaKemasan = n.hargaKemasan;
    if (n.beratVolume !== null) {
      if (!(n.beratVolume > 0)) return fail('Berat/Volume harus lebih dari 0');
      it.beratVolume = n.beratVolume;
      it.satuan = str_(get('satuan'));
      if (!it.satuan) return fail('Satuan wajib diisi bila Berat/Volume diisi');
    }
    const bentuk = str_(get('bentukEcer'));
    it.bisaEcer = n.hargaEcer !== null || n.isiEcer !== null || !!bentuk;
    if (it.bisaEcer) {
      if (!(n.hargaEcer > 0)) return fail('Harga Eceran wajib diisi (barang ini terbaca bisa diecer)');
      it.hargaEcer = n.hargaEcer;
      it.isiEcer = n.isiEcer !== null ? n.isiEcer : it.beratVolume;
      if (!(it.isiEcer > 0)) return fail('Jumlah Ecer per Kemasan wajib diisi');
      it.bentukEcer = bentuk || it.satuan;
      if (!it.bentukEcer) return fail('Bentuk Ecer wajib diisi');
      if (n.stokAwalEcer) stok += n.stokAwalEcer / it.isiEcer;
    } else if (n.stokAwalEcer) {
      return fail('Stok Awal Eceran hanya untuk barang yang bisa diecer (isi Harga Eceran)');
    }
  } else {
    it.ukuran = ukuran;
    if (!(n.harga > 0)) return fail('Harga per Ukuran wajib diisi');
    it.harga = n.harga;
    if (n.stokAwalEcer) return fail('Stok Awal Eceran hanya untuk barang berkemasan; isi Stok Awal saja');
  }
  if (stok < 0) return fail('Stok awal tidak boleh minus');
  return { item: it, stok: stok };
}

/** Angka dari sel: menerima 325000, "325.000", "Rp 325.000", "2,5". Kosong → null, tak dikenali → NaN. */
function num_(v) {
  if (v === '' || v === null || v === undefined) return null;
  if (typeof v === 'number') return v;
  let t = String(v).replace(/rp\.?/ig, '').replace(/\s+/g, '');
  if (!t) return null;
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) t = t.replace(/\./g, '').replace(',', '.');
  else t = t.replace(',', '.');
  if (!/^(\d+(\.\d*)?|\.\d+)$/.test(t)) return NaN;
  return Number(t);
}

function str_(v) {
  return (v === null || v === undefined ? '' : String(v)).replace(/\s+/g, ' ').trim();
}

function norm_(s) {
  return str_(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

/** Sama dengan pemeriksaan barang kembar di aplikasi. */
function dupKey_(d) {
  return d.berkemasan
    ? ['k', norm_(d.tipe), norm_(d.nama), norm_(d.kemasan), Number(d.beratVolume) || '', norm_(d.satuan)].join('|')
    : ['u', norm_(d.tipe), norm_(d.nama), norm_(d.ukuran)].join('|');
}

function fullName_(it) {
  let v;
  if (it.berkemasan) {
    v = it.kemasan || '';
    if (it.beratVolume) v += ' ' + fmtNum_(it.beratVolume) + (it.satuan ? ' ' + it.satuan : '');
  } else {
    v = 'per ' + (it.ukuran || '-');
  }
  v = v.trim();
  return v ? it.nama + ' — ' + v : it.nama;
}

// ------------------------------------------------------------------
// Bantuan sheet
// ------------------------------------------------------------------

/** Ambil (atau buat) sheet beserta peta kolomnya. Kolom dicari dari judulnya, jadi urutan kolom boleh diubah. */
function table_(def) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(def.name);
  if (!sh) sh = ss.insertSheet(def.name);
  const lastCol = sh.getLastColumn();
  const head = lastCol > 0 ? sh.getRange(1, 1, 1, lastCol).getValues()[0].map(function (x) { return String(x).trim(); }) : [];
  const missing = def.cols.filter(function (c) { return head.indexOf(c[1]) < 0; }).map(function (c) { return c[1]; });
  if (missing.length) {
    const start = head.length + 1;
    const needCols = start + missing.length - 1;
    if (needCols > sh.getMaxColumns()) sh.insertColumnsAfter(sh.getMaxColumns(), needCols - sh.getMaxColumns());
    sh.getRange(1, start, 1, missing.length).setNumberFormat('@').setValues([missing]);
    for (let i = 0; i < missing.length; i++) head.push(missing[i]);
    sh.getRange(1, 1, 1, head.length).setFontWeight('bold').setBackground('#d9ead3');
    sh.setFrozenRows(1);
  }
  const hm = {};
  def.cols.forEach(function (c) { hm[c[0]] = head.indexOf(c[1]); });
  return { sh: sh, def: def, hm: hm, width: head.length };
}

function readTable_(t) {
  const last = t.sh.getLastRow();
  const raw = last > 1 ? t.sh.getRange(2, 1, last - 1, t.width).getValues() : [];
  return { raw: raw, rows: raw.map(function (v) { return rowToObj_(v, t); }) };
}

function readColumns_(t, keys) {
  const last = t.sh.getLastRow();
  if (last < 2) return [];
  const cols = keys.map(function (k) {
    const type = colType_(t.def, k);
    return t.sh.getRange(2, t.hm[k] + 1, last - 1, 1).getValues().map(function (r) { return fromCell_(r[0], type); });
  });
  const out = [];
  for (let i = 0; i < last - 1; i++) {
    const o = {};
    keys.forEach(function (k, j) { o[k] = cols[j][i]; });
    out.push(o);
  }
  return out;
}

function appendRows_(t, objs) {
  if (!objs.length) return;
  const start = t.sh.getLastRow() + 1;
  ensureRows_(t.sh, start + objs.length - 1);
  applyFormats_(t, start, objs.length);
  const values = objs.map(function (o) { return objToRow_(o, t, blank_(t.width)); });
  t.sh.getRange(start, 1, objs.length, t.width).setValues(values);
}

function writeTable_(t, B) {
  const n = B.rows.length;
  if (!n) return;
  ensureRows_(t.sh, n + 1);
  applyFormats_(t, 2, n);
  const values = B.rows.map(function (o, i) { return objToRow_(o, t, B.raw[i] ? B.raw[i].slice() : blank_(t.width)); });
  t.sh.getRange(2, 1, n, t.width).setValues(values);
}

function applyFormats_(t, start, n) {
  t.def.cols.forEach(function (c) {
    const f = FORMATS[c[2]];
    if (f) t.sh.getRange(start, t.hm[c[0]] + 1, n, 1).setNumberFormat(f);
  });
}

function ensureRows_(sh, lastNeeded) {
  const max = sh.getMaxRows();
  if (lastNeeded > max) sh.insertRowsAfter(max, lastNeeded - max);
}

function blank_(w) {
  const a = [];
  for (let i = 0; i < w; i++) a.push('');
  return a;
}

function colType_(def, key) {
  for (let i = 0; i < def.cols.length; i++) if (def.cols[i][0] === key) return def.cols[i][2];
  return 'text';
}

function rowToObj_(v, t) {
  const o = {};
  t.def.cols.forEach(function (c) { o[c[0]] = fromCell_(v[t.hm[c[0]]], c[2]); });
  return o;
}

function objToRow_(o, t, base) {
  t.def.cols.forEach(function (c) { base[t.hm[c[0]]] = toCell_(o[c[0]], c[2]); });
  return base;
}

function fromCell_(v, type) {
  if (type === 'bool') return v === true || /^(ya|true|1)$/i.test(String(v).trim());
  if (type === 'num' || type === 'money') {
    if (v === '' || v == null) return null;
    const n = Number(v);
    return isNaN(n) ? null : n;
  }
  if (type === 'date') {
    if (v instanceof Date) return v.getTime();
    if (v === '' || v == null) return null;
    const ms = new Date(v).getTime();
    return isNaN(ms) ? null : ms;
  }
  return v == null ? '' : String(v);
}

function toCell_(v, type) {
  if (type === 'bool') return v ? 'Ya' : 'Tidak';
  if (type === 'num' || type === 'money') return v === null || v === undefined || v === '' || isNaN(Number(v)) ? '' : Number(v);
  if (type === 'date') return v ? new Date(Number(v)) : '';
  const s = v == null ? '' : String(v);
  return s.charAt(0) === '=' ? "'" + s : s; // cegah teks terbaca sebagai rumus
}

function pickItem_(d) {
  const o = {};
  ITEM_KEYS.forEach(function (k) { o[k] = d[k] === undefined ? null : d[k]; });
  o.berkemasan = !!o.berkemasan;
  o.bisaEcer = !!o.bisaEcer;
  o.dihapus = !!o.dihapus;
  return o;
}

function publicItem_(r) {
  const o = pickItem_(r);
  o.stok = Number(r.stok) || 0;
  return o;
}

function round_(x, d) {
  const f = Math.pow(10, d);
  return Math.round((Number(x) || 0) * f) / f;
}

function fmtNum_(n) {
  return String(round_(n, 3)).replace('.', ',');
}

/** Sama dengan tampilan di aplikasi: "9 Karung + 22 kg". */
function stokText_(it, base) {
  const neg = base < -1e-9;
  const b = Math.abs(Number(base) || 0);
  const isi = Number(it.isiEcer);
  const parts = [];
  if (it.berkemasan && it.bisaEcer && isi > 0) {
    const totalEcer = round_(b * isi, 3);
    const kem = Math.floor(round_(totalEcer / isi, 6));
    const sisa = round_(totalEcer - kem * isi, 3);
    if (kem > 0 || sisa === 0) parts.push(fmtNum_(kem) + ' ' + (it.kemasan || ''));
    if (sisa > 0) parts.push(fmtNum_(sisa) + ' ' + (it.bentukEcer || ''));
  } else {
    parts.push(fmtNum_(b) + ' ' + ((it.berkemasan ? it.kemasan : it.ukuran) || ''));
  }
  return (neg ? '-' : '') + parts.join(' + ').trim();
}
