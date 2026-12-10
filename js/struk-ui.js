// Cetak dan bagikan struk, serta chip status printer di bilah atas.

import { h, icon, toast, chipStatus } from './ui.js';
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
    const keSetelan = e.code === 'notConnected' || e.code === 'nobt';
    toast(keSetelan
      ? h('span', { class: 'toast__text' }, e.message, ' ', h('a', { class: 'toast__btn', href: '#/pengaturan' }, 'Buka Pengaturan'))
      : e.message || String(e), 'err', 7000);
    return false;
  } finally {
    if (btn) btn.disabled = false;
  }
}

/** Bagikan struk sebagai teks (WhatsApp). Nomor telp pelanggan bon dipakai bila ada. */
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

const TEKS = {
  connected: ['Siap', 'ok'],
  connecting: ['Menyambung…', 'warn'],
  disconnected: ['Belum siap', 'error'],
  perluSambung: ['Belum siap', 'error'],
  none: ['Belum siap', 'error'],
  rawbt: ['RawBT', 'ok'],
};

/** Chip printer di bilah atas (Kasir). Tidak tampil bila printer belum pernah diatur. */
export function printerChip() {
  const wrap = h('span');
  const render = (s = printerStatus()) => {
    if (s.status === 'none') {
      wrap.replaceChildren();
      return;
    }
    const [text, tone] = TEKS[s.status] || TEKS.none;
    wrap.replaceChildren(chipStatus({ text, tone, iconName: 'printer', compact: true, href: '#/pengaturan', title: 'Printer struk' }));
  };
  render();
  const off = onPrinter(render);
  return { el: wrap, destroy: off };
}

export { icon };
