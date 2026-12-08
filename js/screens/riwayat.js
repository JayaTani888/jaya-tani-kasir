// Riwayat transaksi per tanggal (dari perangkat ini).

import { h, icon, textField, toast, modal } from '../ui.js';
import { getTransaksiByDate, onChange, batalTransaksi, peranLabel, state, setMeta } from '../store.js';
import { rp, fmtNum, localDate, shiftDate, fmtDateLong, fmtTime } from '../format.js';
import { strukButtons } from '../struk-ui.js';
import { askPin } from '../admin.js';
import { scheduleSync } from '../sync.js';

export function RiwayatScreen() {
  let tanggal = localDate();
  const openIds = new Set();

  const dateIn = h('input', { type: 'date', class: 'date-input', value: tanggal, max: localDate(), 'aria-label': 'Tanggal' });
  dateIn.addEventListener('change', () => {
    if (dateIn.value) {
      tanggal = dateIn.value;
      load();
    }
  });
  const prevB = h('button', { type: 'button', class: 'btn btn-ghost btn-sm', 'aria-label': 'Hari sebelumnya', onclick: () => go(-1) }, '‹');
  const nextB = h('button', { type: 'button', class: 'btn btn-ghost btn-sm', 'aria-label': 'Hari berikutnya', onclick: () => go(1) }, '›');
  function go(n) {
    const t = shiftDate(tanggal, n);
    if (t > localDate()) return;
    tanggal = t;
    dateIn.value = t;
    load();
  }

  const sum = h('div', { class: 'card day-sum' });
  const listEl = h('div', { class: 'trx-list' });

  // ---- Admin: batalkan / ubah transaksi (perlu PIN) ----
  async function batalkan(t, { ubah = false } = {}) {
    const role = await askPin({
      title: ubah ? 'Ubah transaksi' : 'Batalkan transaksi',
      note: `No. ${t.noTrx} · ${rp(t.total)}`,
    });
    if (!role) return;
    const alasan = textField({ label: 'Alasan (opsional), mis. tercatat dua kali' });
    modal({
      title: ubah ? 'Ubah transaksi ini?' : 'Batalkan transaksi ini?',
      body: h('div', { class: 'form' },
        h('p', { class: 'modal-msg' }, ubah
          ? 'Transaksi ini dibatalkan (stok dikembalikan), lalu barang-barangnya dimasukkan lagi ke Daftar Belanja untuk diperbaiki dan disimpan ulang dengan nomor baru.'
          : 'Stok barang dikembalikan. Bila transaksi ini punya bon, bonnya ikut terhapus. Di spreadsheet, baris transaksi ditandai “Dibatalkan”.'),
        t.bon ? h('p', { class: 'modal-msg bon-line' }, `Bon atas nama ${t.bon.nama} ikut terhapus.`) : null,
        alasan.el),
      actions: [
        { label: 'Kembali', class: 'btn-ghost' },
        {
          label: ubah ? 'Ubah' : 'Batalkan transaksi',
          class: 'btn-cancel',
          onClick: async () => {
            try {
              await batalTransaksi(t, role, alasan.raw);
            } catch (e) {
              toast(`Gagal: ${e.message || e}`, 'err', 5000);
              return false;
            }
            scheduleSync(800);
            toast(`Transaksi ${t.noTrx} dibatalkan oleh ${peranLabel(role)}`, 'ok', 3500);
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

  // Masukkan barang transaksi lama ke Daftar Belanja (ditambahkan ke isi yang sudah ada).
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

  function card(t) {
    const batal = !!t.batal;
    const d = h('details', { class: `trx ${batal ? 'batal' : ''}`, open: openIds.has(t.id) },
      h('summary', null,
        h('span', { class: 'trx-main' }, h('b', null, t.noTrx), h('span', { class: 'muted small' }, `${fmtTime(t.waktu)} · ${t.lines.length} barang`)),
        h('span', { class: 'trx-side' }, h('b', { class: 'trx-total' }, rp(t.total)),
          batal ? h('span', { class: 'badge batal' }, 'Dibatalkan') : null,
          !batal && t.bon ? h('span', { class: 'badge bon' }, 'Bon') : null,
          h('span', { class: `badge ${t.synced ? '' : 'wait'}` }, t.synced ? 'Terkirim' : 'Menunggu'))),
      h('ul', { class: 'trx-lines' },
        t.lines.map((l) =>
          h('li', null,
            h('span', null, l.label || `${l.nama}${l.variant && l.mode !== 'ukuran' ? ` (${l.variant})` : ''}`, h('span', { class: 'muted small' }, ` · ${fmtNum(l.qty)} ${l.unit} × ${rp(l.price)}`)),
            h('span', null, rp(l.subtotal))))),
      t.bon
        ? h('div', { class: 'trx-pay small bon-line' }, `Dibayar ${rp(t.bayar)} · Bon atas nama ${t.bon.nama} · sisa saat belanja ${rp(t.bon.sisa)}`)
        : t.bayar != null ? h('div', { class: 'trx-pay muted small' }, `Uang diterima ${rp(t.bayar)} · Kembalian ${rp(t.kembalian)}`) : null,
      batal
        ? h('div', { class: 'trx-pay small batal-line' },
          `Dibatalkan oleh ${peranLabel(t.batal.by)} · ${fmtTime(t.batal.waktu)}${t.batal.alasan ? ` · ${t.batal.alasan}` : ''}`)
        : h('div', { class: 'trx-actions' },
          strukButtons(t),
          h('div', { class: 'admin-btns' },
            h('button', { type: 'button', class: 'btn btn-ghost btn-sm', onclick: () => batalkan(t, { ubah: true }) }, icon('edit', 16), 'Ubah'),
            h('button', { type: 'button', class: 'btn btn-ghost btn-sm danger-text', onclick: () => batalkan(t) }, icon('x', 16), 'Batalkan'))));
    d.addEventListener('toggle', () => (d.open ? openIds.add(t.id) : openIds.delete(t.id)));
    return d;
  }

  let seq = 0;
  async function load() {
    const my = ++seq;
    const rows = (await getTransaksiByDate(tanggal)).sort((a, b) => b.waktu - a.waktu);
    if (my !== seq) return;
    const aktif = rows.filter((t) => !t.batal);
    const total = aktif.reduce((a, t) => a + t.total, 0);
    const nBatal = rows.length - aktif.length;
    nextB.disabled = tanggal >= localDate();
    sum.replaceChildren(
      h('div', null, h('div', { class: 'muted small' }, fmtDateLong(tanggal)), h('div', { class: 'big' }, rp(total))),
      h('div', { class: 'muted' }, `${aktif.length} transaksi${nBatal ? ` · ${nBatal} dibatalkan` : ''}`));
    listEl.replaceChildren(...(rows.length ? rows.map(card) : [h('p', { class: 'muted empty' }, 'Belum ada transaksi di tanggal ini.')]));
  }

  const off = onChange(load);
  load();
  return {
    title: 'Riwayat Transaksi',
    el: h('div', { class: 'page-riwayat' },
      h('div', { class: 'day-nav' }, prevB, dateIn, nextB),
      sum,
      listEl,
      h('p', { class: 'muted small foot' }, 'Hanya menampilkan transaksi dari perangkat ini. Transaksi dari semua perangkat ada di sheet “Transaksi Harian”.')),
    destroy: off,
  };
}
