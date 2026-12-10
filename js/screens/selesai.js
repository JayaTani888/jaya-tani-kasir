// Transaksi tersimpan (DESIGN.md bagian 6, mockup KasirSelesai.dc.html).
// Selalu tampil setelah Selesai: ringkasan, pratinjau struk, Cetak struk / Kirim ke WA / Transaksi baru.

import { h, icon, summary, empty, trackBar } from '../ui.js';
import { getTransaksi } from '../store.js';
import { rp, fmtDateTime } from '../format.js';
import { strukText, kertasLabel } from '../struk.js';
import { cetak, bagikan } from '../struk-ui.js';

export function SelesaiScreen(id) {
  const body = h('div', { class: 'stack' }, h('p', { class: 'loading' }, 'Memuat…'));
  const bar = h('div', { class: 'bottombar bottombar--center', hidden: true });
  let untrack = () => {};
  let alive = true;

  getTransaksi(id).then((trx) => {
    if (!alive) return;
    if (!trx) {
      body.replaceChildren(h('div', { class: 'card' },
        empty('Transaksi tidak ditemukan di HP ini. Lihat daftar lengkap di Riwayat transaksi.'),
        h('a', { class: 'btn btn-secondary btn--block', href: '#/riwayat' }, 'Buka Riwayat transaksi')));
      return;
    }
    render(trx);
  }).catch((e) => {
    body.replaceChildren(h('div', { class: 'card' }, empty(`Transaksi tidak bisa dibuka: ${e.message || e}`)));
  });

  function render(trx) {
    const n = (trx.lines || []).length;
    const rows = [
      h('div', { class: 'done-card__row' }, h('span', null, 'Total'), h('b', null, rp(trx.total))),
      h('div', { class: 'done-card__row' }, h('span', null, trx.bon ? 'Dibayar' : 'Uang diterima'), h('b', null, rp(trx.bayar))),
    ];
    const hasil = trx.bon
      ? summary({ label: 'Sisa bon', value: rp(trx.bon.sisa), bon: true, lg: true })
      : summary({ label: 'Kembalian', value: rp(trx.kembalian), lg: true });
    body.replaceChildren(
      h('section', { class: 'card done-card' },
        h('span', { class: 'done-card__icon' }, icon('check', 34, 2.6)),
        h('h2', { class: 'done-card__title' }, 'Transaksi tersimpan'),
        h('p', { class: 't-muted' }, `${n} barang · ${fmtDateTime(trx.waktu)}`),
        h('div', { class: 'done-card__rows' }, ...rows, hasil,
          trx.bon ? h('p', { class: 't-sm t-bon t-bold' }, `Bon atas nama ${trx.bon.nama}. Lihat di Catatan bon.`) : null)),
      h('section', { class: 'struk', 'aria-label': 'Pratinjau struk' },
        h('h3', { class: 'struk__title' }, `Pratinjau struk ${kertasLabel()}`),
        h('pre', { class: 'struk__text' }, strukText(trx, undefined, { lebarAsli: true }))),
    );
    const printBtn = h('button', { type: 'button', class: 'btn btn-primary btn--lg btn--block' }, icon('printer', 24), 'Cetak struk');
    printBtn.addEventListener('click', () => cetak(trx, printBtn));
    bar.replaceChildren(
      printBtn,
      h('div', { class: 'bottombar__pair' },
        h('button', { type: 'button', class: 'btn btn-secondary', onclick: () => bagikan(trx) }, 'Kirim ke WA'),
        h('a', { class: 'btn btn-outline', href: '#/kasir' }, 'Transaksi baru')));
    bar.hidden = false;
    untrack = trackBar(bar);
  }

  return {
    title: 'Kasir',
    back: '#/kasir',
    el: h('div', { class: 'narrow' }, body, bar),
    destroy() {
      alive = false;
      untrack();
    },
  };
}
