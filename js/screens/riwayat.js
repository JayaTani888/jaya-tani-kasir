// Riwayat transaksi (DESIGN.md bagian 6, mockup Riwayat.dc.html): chip tanggal, ringkasan,
// kartu transaksi yang bisa dibuka-tutup. Ubah dan Batalkan perlu PIN admin.

import { h, icon, chipChoice, field, badge, empty, note, sheet, toast } from '../ui.js';
import { getTransaksiByDate, onChange, batalTransaksi, peranLabel, state, setMeta } from '../store.js';
import { rp, fmtNum, localDate, shiftDate, fmtDateLong, fmtTime } from '../format.js';
import { cetak, bagikan } from '../struk-ui.js';
import { askPin } from '../admin.js';
import { scheduleSync } from '../sync.js';

export function RiwayatScreen() {
  const hariIni = localDate();
  let tanggal = hariIni;
  const openIds = new Set();

  const pilihan = chipChoice({
    options: [
      { value: 'hari', label: 'Hari ini' },
      { value: 'kemarin', label: 'Kemarin' },
      { value: 'pilih', label: 'Pilih tanggal' },
    ],
    value: 'hari',
    solid: true,
    label: 'Tanggal',
    onChange: (v) => {
      if (v === 'hari') setTanggal(hariIni);
      else if (v === 'kemarin') setTanggal(shiftDate(hariIni, -1));
      else pilihTanggal();
    },
  });
  const pilihBtn = pilihan.buttons[2];
  const judulTgl = h('p', { class: 't-sm t-muted' });

  function setTanggal(t) {
    tanggal = t;
    pilihan.value = t === hariIni ? 'hari' : t === shiftDate(hariIni, -1) ? 'kemarin' : 'pilih';
    pilihBtn.textContent = pilihan.value === 'pilih' ? new Date(`${t}T00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Pilih tanggal';
    load();
  }

  function pilihTanggal() {
    const f = field({ label: 'Tanggal', type: 'date', value: tanggal });
    f.input.max = hariIni;
    sheet({
      title: 'Pilih tanggal',
      body: f.el,
      actions: [
        { label: 'Batal', class: 'btn-secondary', onClick: () => setTanggal(tanggal) },
        {
          label: 'Tampilkan',
          class: 'btn-primary',
          onClick: () => {
            const v = f.input.value;
            if (!v || v > hariIni) {
              f.setError('Pilih tanggal hari ini atau sebelumnya');
              return false;
            }
            setTanggal(v);
            return true;
          },
        },
      ],
      onClose: (v) => { if (v === undefined) setTanggal(tanggal); },
    });
  }

  const stats = h('div', { class: 'stats' });
  const listEl = h('div', { class: 'stack stack--sm' });

  // ---- Admin: batalkan / ubah transaksi (perlu PIN) ----
  async function batalkan(t, { ubah = false } = {}) {
    const role = await askPin({ untuk: `${ubah ? 'ubah' : 'batalkan'} transaksi ${fmtTime(t.waktu)} · ${rp(t.total)}` });
    if (!role) return;
    const alasan = field({ label: 'Alasan (boleh kosong)', placeholder: 'mis. tercatat dua kali' });
    sheet({
      title: ubah ? 'Ubah transaksi ini?' : 'Batalkan transaksi ini?',
      sub: `No. ${t.noTrx} · ${rp(t.total)}`,
      body: h('div', { class: 'stack' },
        h('p', { class: 'sheet__msg' }, ubah
          ? 'Transaksi ini dibatalkan (stok dikembalikan), lalu barangnya dimasukkan lagi ke daftar belanja Kasir untuk diperbaiki dan disimpan dengan nomor baru.'
          : 'Stok barang dikembalikan. Di spreadsheet, transaksi ditandai "Dibatalkan" (tidak dihapus).'),
        t.bon ? note(`Bon atas nama ${t.bon.nama} ikut terhapus.`) : null,
        alasan.el),
      actions: [
        { label: 'Kembali', class: 'btn-secondary' },
        {
          label: ubah ? 'Ubah transaksi' : 'Batalkan transaksi',
          class: 'btn-danger',
          onClick: async () => {
            try {
              await batalTransaksi(t, role, alasan.raw);
            } catch (e) {
              toast(`Gagal: ${e.message || e}`, 'err', 5000);
              return false;
            }
            scheduleSync(800);
            toast(`Transaksi ${fmtTime(t.waktu)} dibatalkan oleh ${peranLabel(role)}`, 'ok', 3500);
            if (ubah) {
              await keKasir(t);
              location.hash = '#/kasir';
            }
            return true;
          },
        },
      ],
    });
  }

  // Masukkan barang transaksi lama ke daftar belanja (ditambahkan ke isi yang sudah ada).
  async function keKasir(t) {
    const cart = state.meta.cart && Array.isArray(state.meta.cart.lines) ? JSON.parse(JSON.stringify(state.meta.cart)) : { lines: [] };
    for (const l of t.lines) {
      const it = state.items.get(l.itemId);
      const isi = l.isi ?? (l.mode === 'ecer' ? Number(it?.isiEcer) || 1 : 1);
      cart.lines.push({
        key: `${l.itemId}|${l.mode}`, itemId: l.itemId, tipe: l.tipe, nama: l.nama, variant: l.variant, label: l.label,
        berkemasan: it ? it.berkemasan : l.mode !== 'ukuran', kemasan: it?.kemasan, ukuran: it?.ukuran,
        mode: l.mode, unit: l.unit, price: l.price, priceNormal: l.priceNormal ?? l.price, isi, qty: l.qty, subtotal: l.subtotal,
      });
    }
    await setMeta('cart', cart);
  }

  function kartu(t) {
    const batal = !!t.batal;
    const open = openIds.has(t.id);
    const chip = batal ? badge('Dibatalkan', 'danger') : t.bon ? badge('Bon', 'bon') : badge('Lunas', 'ok');
    const head = h('button', { type: 'button', class: 'trx__head', 'aria-expanded': open ? 'true' : 'false' },
      h('span', { class: 'trx__main' },
        h('span', { class: 'trx__meta' }, `${fmtTime(t.waktu)} · ${t.lines.length} barang${t.synced ? '' : ' · belum terkirim'}`),
        h('span', { class: 'trx__total' }, rp(t.total))),
      chip,
      h('span', { class: 'trx__chev' }, icon('chevDown', 22)));
    const card = h('article', { class: `trx ${open ? 'is-open' : ''} ${batal ? 'is-batal' : ''}`.trim() }, head);
    if (open) {
      const bayarInfo = t.bon
        ? `Dibayar ${rp(t.bayar)} · bon atas nama ${t.bon.nama} (sisa saat belanja ${rp(t.bon.sisa)})`
        : t.bayar != null ? `Uang diterima ${rp(t.bayar)} · kembalian ${rp(t.kembalian)}` : '';
      const cetakBtn = h('button', { type: 'button', class: 'btn btn-primary' }, 'Cetak ulang');
      cetakBtn.addEventListener('click', () => cetak(t, cetakBtn));
      card.append(h('div', { class: 'trx__body' },
        h('div', { class: 'trx__lines' }, t.lines.map((l) => h('div', { class: 'trx__line' },
          h('span', null, `${l.label || l.nama} · ${fmtNum(l.qty)} ${l.unit}`), h('b', null, rp(l.subtotal))))),
        bayarInfo ? h('p', { class: 't-sm t-muted' }, `No. ${t.noTrx} · ${bayarInfo}`) : null,
        batal
          ? note(`Dibatalkan oleh ${peranLabel(t.batal.by)} · ${fmtTime(t.batal.waktu)}${t.batal.alasan ? ` · ${t.batal.alasan}` : ''}`, 'danger', 'x')
          : h('div', { class: 'trx__actions' },
            cetakBtn,
            h('button', { type: 'button', class: 'btn btn-secondary', onclick: () => bagikan(t) }, 'Kirim ke WA'),
            h('button', { type: 'button', class: 'btn btn-secondary', onclick: () => batalkan(t, { ubah: true }) }, icon('lock', 18), 'Ubah'),
            h('button', { type: 'button', class: 'btn btn-danger', onclick: () => batalkan(t) }, icon('lock', 18), 'Batalkan'))));
    }
    head.addEventListener('click', () => {
      if (openIds.has(t.id)) openIds.delete(t.id);
      else openIds.add(t.id);
      card.replaceWith(kartu(t));
    });
    return card;
  }

  let seq = 0;
  async function load() {
    const my = ++seq;
    const rows = (await getTransaksiByDate(tanggal)).sort((a, b) => b.waktu - a.waktu);
    if (my !== seq) return;
    const aktif = rows.filter((t) => !t.batal);
    const total = aktif.reduce((a, t) => a + t.total, 0);
    judulTgl.textContent = fmtDateLong(tanggal);
    stats.replaceChildren(
      h('div', { class: 'stat' }, h('span', { class: 'stat__label' }, 'Penjualan'), h('span', { class: 'stat__value' }, rp(total))),
      h('div', { class: 'stat' }, h('span', { class: 'stat__label' }, 'Transaksi'), h('span', { class: 'stat__value' }, String(aktif.length))));
    listEl.replaceChildren(...(rows.length
      ? rows.map(kartu)
      : [h('div', { class: 'card' }, empty('Belum ada transaksi di tanggal ini.'))]));
  }

  const off = onChange(load);
  load();
  return {
    title: 'Riwayat transaksi',
    el: h('div', { class: 'stack narrow' },
      pilihan.el,
      judulTgl,
      stats,
      listEl,
      h('p', { class: 't-xs t-faint' }, 'Hanya transaksi dari HP ini. Transaksi dari semua HP ada di sheet "Transaksi Harian". Ketuk kartu untuk membuka atau menutup.')),
    destroy: off,
  };
}
