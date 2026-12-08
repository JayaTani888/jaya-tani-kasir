// Tombol "Cetak struk" dan "Bagikan struk" yang dipakai di Kasir dan Riwayat.

import { h, icon, toast } from './ui.js';
import { printStruk, printerMode, onPrinter, printerStatus } from './printer.js';
import { strukText } from './struk.js';

export async function cetak(trx, btn) {
  if (btn) btn.disabled = true;
  try {
    await printStruk(trx);
    toast(printerMode() === 'rawbt' ? 'Struk dikirim ke RawBT' : 'Struk dicetak', 'ok', 2000);
    return true;
  } catch (e) {
    console.warn(e);
    const toSettings = e.code === 'notConnected' || e.code === 'nobt';
    toast(toSettings
      ? h('span', { class: 'toast-row' }, h('span', null, e.message),
        h('a', { class: 'toast-btn', href: '#/pengaturan' }, icon('settings', 16), 'Pengaturan'))
      : e.message || String(e), 'err', 7000);
    return false;
  } finally {
    if (btn) btn.disabled = false;
  }
}

/** Bagikan struk sebagai teks (WhatsApp, dll.). Nomor telp pelanggan bon dipakai bila ada. */
export async function bagikan(trx) {
  const text = '```\n' + strukText(trx) + '\n```';
  const telp = String(trx.bon?.telp || '').replace(/\D/g, '');
  if (!telp && navigator.share) {
    try {
      await navigator.share({ text });
      return;
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
  }
  const nomor = telp ? (telp.startsWith('0') ? `62${telp.slice(1)}` : telp) : '';
  window.open(`https://wa.me/${nomor}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
}

/** Dua tombol kecil: Cetak struk + Bagikan. */
export function strukButtons(trx) {
  const pBtn = h('button', { type: 'button', class: 'btn btn-print btn-sm' }, icon('printer', 18), 'Cetak struk');
  pBtn.addEventListener('click', () => cetak(trx, pBtn));
  const sBtn = h('button', { type: 'button', class: 'btn btn-ghost btn-sm', onclick: () => bagikan(trx) }, icon('share', 18), trx.bon?.telp ? 'Kirim ke WA pelanggan' : 'Bagikan struk');
  return h('div', { class: 'struk-btns' }, pBtn, sBtn);
}

const STATUS_TEXT = {
  connected: 'Printer tersambung',
  connecting: 'Menyambungkan printer…',
  disconnected: 'Printer tidak terjangkau',
  none: 'Printer belum disambungkan',
  perluSambung: 'Sambungkan printer lagi',
  rawbt: 'Cetak lewat RawBT',
};

/** Penanda kecil status printer (dipakai di Kasir). Ketuk → Pengaturan. */
export function printerChip() {
  const el = h('a', { class: 'printer-chip', href: '#/pengaturan', title: 'Atur printer di Pengaturan' });
  const render = (s = printerStatus()) => {
    el.className = `printer-chip ${s.status}`;
    el.replaceChildren(icon('printer', 16), h('span', null, STATUS_TEXT[s.status] || ''));
  };
  render();
  const off = onPrinter(render);
  return { el, destroy: off };
}
