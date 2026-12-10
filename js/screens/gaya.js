// Katalog komponen tersembunyi (#/gaya), DESIGN.md bagian 9.
// Buka setelah setiap perubahan tampilan untuk memeriksa semua komponen dan keadaannya.

import {
  h, icon, field, selectField, segmented, choiceGrid, chipChoice, stepper, searchBox, chipStatus, badge,
  summary, empty, note, menuRow, keypad, sheet, confirmSheet, toast,
} from '../ui.js';

const WARNA = [
  'action', 'action-press', 'action-deep', 'success-bg', 'page', 'surface', 'surface-muted', 'text', 'text-muted',
  'text-faint', 'icon-muted', 'border-input', 'border', 'divider', 'bon', 'bon-text', 'bon-text-deep', 'bon-bg',
  'danger', 'danger-text', 'danger-bg', 'on-action-soft', 'camera',
];
const HURUF = ['total', 'hero', 'xl', 'lg', 'md', 'base', 'sm', 'xs'];

const bagian = (judul, ...isi) => h('section', { class: 'stack stack--sm' }, h('h2', { class: 'group-title' }, judul), ...isi);

export function GayaScreen() {
  const salah = field({ label: 'Isian dengan kesalahan', value: 'abc', hint: 'Petunjuk selalu di bawah kotak' });
  salah.setError('Isi angka yang benar');
  const pinDots = (n, err = false) => h('div', { class: `pin-dots ${err ? 'pin-dots--err' : ''}`.trim() },
    Array.from({ length: 6 }, (_, i) => h('span', { class: `pin-dots__dot ${i < n ? 'is-on' : ''}`.trim() })));
  const trx = (open, batal = false) => h('div', { class: `trx ${open ? 'is-open' : ''} ${batal ? 'is-batal' : ''}`.trim() },
    h('div', { class: 'trx__head' },
      h('div', { class: 'trx__main' }, h('span', { class: 'trx__meta' }, '21.30 · 3 barang'), h('span', { class: 'trx__total' }, 'Rp187.000')),
      batal ? badge('Batal', 'danger') : badge(open ? 'Bon' : 'Lunas', open ? 'bon' : 'ok'),
      h('span', { class: 'trx__chev' }, icon('chevDown', 22))),
    open ? h('div', { class: 'trx__body' },
      h('div', { class: 'trx__lines' }, h('div', { class: 'trx__line' }, h('span', null, 'Pupuk Urea 2 kg'), h('b', null, 'Rp24.000'))),
      h('div', { class: 'trx__actions' },
        h('button', { type: 'button', class: 'btn btn-primary' }, 'Cetak ulang'),
        h('button', { type: 'button', class: 'btn btn-secondary' }, 'Kirim ke WA'),
        h('button', { type: 'button', class: 'btn btn-secondary' }, 'Ubah ', icon('lock', 18)),
        h('button', { type: 'button', class: 'btn btn-danger' }, 'Batalkan ', icon('lock', 18)))) : null);

  const el = h('div', { class: 'stack stack--lg narrow' },
    note('Halaman katalog untuk pemeriksaan tampilan (DESIGN.md bagian 9). Tidak tampil di menu.', 'ok', 'alert'),

    bagian('Warna (css/tokens.css)',
      h('div', { class: 'card stack stack--sm' }, WARNA.map((w) => h('div', { class: 'gaya-swatch' },
        h('span', { class: 'gaya-swatch__chip', style: `background: var(--color-${w})` }), h('code', null, `--color-${w}`))))),

    bagian('Huruf',
      h('div', { class: 'card stack stack--xs' }, HURUF.map((t) => h('p', { class: `t-bold`, style: `font-size: var(--text-${t})` }, `--text-${t} Rp187.000`)))),

    bagian('Chip status',
      h('div', { class: 'row row--wrap' },
        chipStatus({ text: 'Tersinkron', tone: 'ok' }),
        chipStatus({ text: 'Offline · 3 menunggu', tone: 'warn' }),
        chipStatus({ text: 'Mengirim…', tone: 'warn', busy: true }),
        chipStatus({ text: 'Belum siap', tone: 'error', iconName: 'printer', compact: true }),
        chipStatus({ text: 'Siap', tone: 'ok', iconName: 'printer', compact: true }))),

    bagian('Tombol',
      h('div', { class: 'stack stack--sm' },
        h('button', { type: 'button', class: 'btn btn-primary btn--lg btn--block' }, 'Selesai · uang pas'),
        h('button', { type: 'button', class: 'btn btn-primary btn--block' }, 'Tambah ke belanja'),
        h('div', { class: 'bottombar__row' },
          h('button', { type: 'button', class: 'btn btn-secondary' }, 'Batal'),
          h('button', { type: 'button', class: 'btn btn-primary' }, 'Simpan barang')),
        h('div', { class: 'bottombar__pair' },
          h('button', { type: 'button', class: 'btn btn-outline' }, 'Transaksi baru'),
          h('button', { type: 'button', class: 'btn btn-danger' }, 'Batalkan')),
        h('button', { type: 'button', class: 'btn btn-bon btn--lg btn--block' }, 'Simpan sebagai bon'),
        h('button', { type: 'button', class: 'btn btn-primary btn--lg btn--block', disabled: true }, 'Uang masih kurang'),
        h('div', { class: 'row' },
          h('button', { type: 'button', class: 'btn-link' }, 'Ubah harga'),
          h('button', { type: 'button', class: 'btn-link btn-link--danger' }, 'Kosongkan'),
          h('button', { type: 'button', class: 'btn-icon', 'aria-label': 'Tutup' }, icon('x', 20, 2.5)),
          h('button', { type: 'button', class: 'btn-icon btn-icon--plain', 'aria-label': 'Hapus' }, icon('x', 22))))),

    bagian('Pilihan',
      segmented({ options: [{ value: 'e', label: 'Eceran (kg)' }, { value: 'k', label: 'Karung' }], value: 'e' }).el,
      choiceGrid({ options: [{ value: 'p', label: 'Uang pas' }, { value: 'l', label: 'Uang lebih' }, { value: 'b', label: 'Bon', tone: 'bon' }], value: 'b' }).el,
      choiceGrid({
        options: [{ value: 'a', label: 'Lunasi' }, { value: 'b', label: 'Rp100.000' }, { value: 'c', label: 'Rp50.000' }], value: 'a', soft: true,
      }).el,
      choiceGrid({
        options: [{ value: 'k', label: 'Karung' }, { value: 'j', label: 'Jerigen' }, { value: 'd', label: 'Dus' }], value: 'j',
        extra: h('button', { type: 'button', class: 'choice-grid__opt choice-grid__add' }, '+ Satuan lain'),
      }).el,
      chipChoice({ options: [{ value: 'h', label: 'Hari ini' }, { value: 'k', label: 'Kemarin' }, { value: 'p', label: 'Pilih tanggal' }], value: 'h', solid: true }).el,
      chipChoice({ options: [{ value: 's', label: 'Salah hitung' }, { value: 'r', label: 'Rusak' }, { value: 'h', label: 'Hilang' }], value: 'r' }).el),

    bagian('Isian',
      field({ label: 'Nama barang', required: true, placeholder: 'contoh: AJI BASS' }).el,
      field({ label: 'Harga per jerigen', mode: 'money', value: 68000, hint: 'Harga jual normal' }).el,
      salah.el,
      field({ label: 'Harga khusus per kg', mode: 'money', value: 14000, className: 'field--bon', hint: 'Harga normal Rp15.000 tetap tercatat di Sheets.' }).el,
      selectField({ label: 'Jenis', options: [{ value: 'Insektisida', label: 'Insektisida' }, { value: '', label: 'Jenis lain…' }], value: 'Insektisida' }).el,
      searchBox({ placeholder: 'contoh: npk 1', onCamera: () => toast('Tombol kamera') }).el,
      stepper({ value: 1, unit: 'kg' }).el),

    bagian('Kartu, baris menu, baris daftar',
      h('div', { class: 'card card--flush' },
        menuRow({ iconName: 'plus', label: 'Barang baru', onClick: () => {} }),
        menuRow({ iconName: 'doc', tone: 'bon', label: 'Catatan bon', right: badge('4 belum lunas', 'bon'), onClick: () => {} }),
        menuRow({ iconName: 'sliders', tone: 'muted', label: 'Pengaturan', sub: 'Tampilan, printer, admin (PIN)', onClick: () => {} })),
      h('div', { class: 'card card--active stack stack--sm' }, h('p', { class: 'card__title' }, 'Kartu aktif'), h('p', null, 'Tepi hijau 2 px.')),
      h('div', { class: 'card card--flush list' },
        h('div', { class: 'list-row' }, h('div', { class: 'list-row__main' }, h('span', { class: 'list-row__name' }, 'Pupuk Urea'), h('span', { class: 'list-row__detail' }, '2 kg × Rp12.000')),
          h('span', { class: 'list-row__value' }, 'Rp24.000')),
        h('div', { class: 'list-row' }, h('div', { class: 'list-row__main' }, h('span', { class: 'list-row__name' }, 'Pak Darto'), h('span', { class: 'list-row__detail list-row__detail--sm' }, '2 bon · terakhir 8 Des')),
          h('span', { class: 'list-row__value list-row__value--bon' }, 'Rp240.000'))),
      h('div', { class: 'card' }, empty('Belum ada barang. Cari barang lalu tekan "Tambah ke belanja".'))),

    bagian('Ringkasan, badge, keterangan',
      summary({ label: 'Kembalian', value: 'Rp13.000', lg: true }),
      summary({ label: 'Uang kurang', value: 'Rp37.000', bon: true }),
      h('div', { class: 'summary summary--bon summary--stack' }, h('span', { class: 'summary__label' }, 'Belum lunas'), h('span', { class: 'summary__value' }, 'Rp1.240.000'), h('span', { class: 'summary__sub' }, 'dari 4 pelanggan')),
      h('div', { class: 'row row--wrap' }, badge('6 karung', 'ok'), badge('2 karung', 'bon'), badge('Batal', 'danger'), badge('Lunas', 'muted')),
      note('Stok hampir habis ditandai oranye.'),
      note('Foto tersimpan.', 'ok', 'check'),
      note('Koreksi butuh PIN admin.', 'danger', 'lock')),

    bagian('Keypad dan PIN',
      h('div', { class: 'card stack' },
        keypad({ keys: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '00', '000'], onKey: () => {} }),
        pinDots(3), h('p', { class: 'pin-msg' }, 'Ketik 6 angka'),
        pinDots(6), h('p', { class: 'pin-msg pin-msg--ok' }, 'PIN diterima'),
        pinDots(6, true), h('p', { class: 'pin-msg pin-msg--err' }, 'PIN salah. Coba lagi.'),
        keypad({ keys: ['1', '2', '3', '', '0', '⌫'], onKey: () => {}, pin: true }))),

    bagian('Riwayat',
      h('div', { class: 'stats' }, h('div', { class: 'stat' }, h('span', { class: 'stat__label' }, 'Penjualan'), h('span', { class: 'stat__value' }, 'Rp1.452.000')),
        h('div', { class: 'stat' }, h('span', { class: 'stat__label' }, 'Transaksi'), h('span', { class: 'stat__value' }, '12'))),
      trx(false), trx(true), trx(false, true)),

    bagian('Struk',
      h('section', { class: 'struk' }, h('h3', { class: 'struk__title' }, 'Pratinjau struk 58 mm'),
        h('pre', { class: 'struk__text' }, '         TOKO JAYA TANI\n--------------------------------\nPupuk Urea\n  2 kg x 12.000           24.000\n--------------------------------\nTOTAL                    187.000'))),

    bagian('Foto barang dan scan',
      h('div', { class: 'photo-grid' },
        h('div', { class: 'photo' }, h('span', { class: 'thumb' }, icon('image', 28)), h('button', { type: 'button', class: 'photo__del', 'aria-label': 'Hapus foto' }, icon('trash', 18))),
        h('button', { type: 'button', class: 'photo photo--add' }, icon('camera', 26), 'Tambah foto')),
      h('button', { type: 'button', class: 'cand is-top' }, h('span', { class: 'thumb' }, icon('image', 24)),
        h('span', { class: 'cand__main' }, h('span', { class: 'cand__name' }, 'AJI BASS 1 Liter'), h('span', { class: 'cand__detail' }, 'Paling mirip'))),
      h('button', { type: 'button', class: 'cand' }, h('span', { class: 'thumb' }, icon('image', 24)),
        h('span', { class: 'cand__main' }, h('span', { class: 'cand__name' }, 'AJI BASS 500 ml'), h('span', { class: 'cand__detail' }, 'Mirip'))),
      h('div', { class: 'row' }, h('span', { class: 'spin', role: 'status', 'aria-label': 'Memproses' }), h('span', null, 'Mengenali barang…'))),

    bagian('Lapisan',
      h('div', { class: 'grid-2' },
        h('button', { type: 'button', class: 'btn btn-secondary', onclick: () => toast('Tersimpan', 'ok') }, 'Toast'),
        h('button', { type: 'button', class: 'btn btn-secondary', onclick: () => toast('Gagal mengirim', 'err') }, 'Toast error'),
        h('button', { type: 'button', class: 'btn btn-secondary', onclick: () => confirmSheet('Semua barang di daftar belanja akan dihapus.', { title: 'Kosongkan daftar belanja?', okText: 'Kosongkan', okClass: 'btn-danger' }) }, 'Sheet konfirmasi'),
        h('button', {
          type: 'button',
          class: 'btn btn-secondary',
          onclick: () => sheet({ title: 'Bayar bon', sub: 'Pak Darto · sisa Rp240.000', body: field({ label: 'Jumlah dibayar', mode: 'money' }).el, actions: [{ label: 'Simpan pembayaran', class: 'btn-primary' }] }),
        }, 'Sheet isian'))),
  );

  return { title: 'Katalog komponen', el };
}
