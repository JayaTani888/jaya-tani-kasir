// Pengaturan (DESIGN.md bagian 6, mockup Pengaturan.dc.html): ukuran tulisan, printer struk,
// simpan ke Google Sheets, dan pintu ke Pengaturan admin (ber-PIN). Koneksi Sheets hanya di admin.

import { h, icon, segmented, chipStatus, menuRow, sheet, toast, getUkuran, applyUkuran } from '../ui.js';
import { contohTrx } from '../struk.js';
import {
  btSupported, pickPrinter, printerName, printerMode, setPrinterMode, forgetPrinter, canRemember, printerStatus, onPrinter,
} from '../printer.js';
import { cetak } from '../struk-ui.js';
import { state, onChange } from '../store.js';
import { syncNow, describeStatus, onSync, isConfigured, syncState } from '../sync.js';
import { fmtTime, fmtRelative, localDate } from '../format.js';
import { appVersion } from '../version.js';

export function SettingsScreen() {
  const offs = [];

  // ---- Ukuran tulisan (per HP) ----
  const ukuran = segmented({
    options: [{ value: 'normal', label: 'Normal' }, { value: 'besar', label: 'Besar' }, { value: 'sangat-besar', label: 'Sangat besar' }],
    value: getUkuran(),
    label: 'Ukuran tulisan',
    onChange: (v) => applyUkuran(v),
  });
  const kartuUkuran = h('section', { class: 'card stack' },
    h('h2', { class: 'card__title' }, 'Ukuran tulisan'),
    ukuran.el,
    h('div', { class: 'preview-size', 'aria-label': 'Contoh tulisan' },
      h('span', { class: 't-md t-bold' }, 'Pupuk Urea'), h('span', { class: 't-lg t-black' }, 'Rp12.000')));

  // ---- Printer struk ----
  const chipSlot = h('span');
  const teksPrinter = h('p');
  const sambungLagi = h('button', { type: 'button', class: 'btn btn-outline btn--block', hidden: true, onclick: pilihPrinter }, icon('printer', 22), 'Sambungkan printer');
  const tesBtn = h('button', { type: 'button', class: 'btn btn-secondary btn--sm' }, 'Tes cetak');
  tesBtn.addEventListener('click', () => cetak(contohTrx(), tesBtn));
  const gantiBtn = h('button', { type: 'button', class: 'btn btn-secondary btn--sm', onclick: gantiPrinter }, 'Ganti printer');

  function renderPrinter() {
    const s = printerStatus();
    const nama = h('b', null, s.name || 'printer');
    if (s.mode === 'rawbt') {
      chipSlot.replaceChildren(chipStatus({ text: 'RawBT', tone: 'ok', compact: true }));
      teksPrinter.replaceChildren('Struk dikirim ke aplikasi ', h('b', null, 'RawBT'), ', lalu RawBT yang mencetak ke printer.');
      sambungLagi.hidden = true;
    } else if (!btSupported()) {
      chipSlot.replaceChildren(chipStatus({ text: 'Belum siap', tone: 'error', compact: true }));
      teksPrinter.textContent = 'HP ini tidak bisa Bluetooth langsung (perlu HP Android + Chrome). Tekan Ganti printer lalu pilih "Lewat aplikasi RawBT", atau kirim struk lewat WA.';
      sambungLagi.hidden = true;
    } else if (s.status === 'none') {
      chipSlot.replaceChildren(chipStatus({ text: 'Belum ada', tone: 'warn', compact: true }));
      teksPrinter.textContent = 'Belum ada printer. Nyalakan printer, tekan Sambungkan printer, lalu pilih printernya dari daftar.';
      sambungLagi.hidden = false;
    } else if (s.status === 'connected') {
      chipSlot.replaceChildren(chipStatus({ text: 'Siap', tone: 'ok', compact: true }));
      teksPrinter.replaceChildren('Tersambung ke ', nama, canRemember()
        ? '. Akan tersambung sendiri saat aplikasi dibuka.'
        : '. Bila aplikasi ditutup penuh, sambungkan sekali lagi di sini.');
      sambungLagi.hidden = true;
    } else if (s.status === 'connecting') {
      chipSlot.replaceChildren(chipStatus({ text: 'Menyambung…', tone: 'warn', busy: true, compact: true }));
      teksPrinter.replaceChildren('Menyambung ke ', nama, '…');
      sambungLagi.hidden = true;
    } else {
      chipSlot.replaceChildren(chipStatus({ text: 'Belum siap', tone: 'error', compact: true }));
      teksPrinter.replaceChildren('Printer ', nama, ' belum tersambung. Nyalakan printer dan dekatkan, lalu tekan Sambungkan printer.');
      sambungLagi.hidden = false;
    }
    tesBtn.disabled = s.mode === 'bt' && s.status === 'none';
  }

  async function pilihPrinter() {
    try {
      const n = await pickPrinter();
      toast(`Tersambung ke ${n}. Printer ini dipakai untuk semua struk.`, 'ok', 4000);
      return true;
    } catch (e) {
      if (e.code !== 'cancel') toast(e.message || String(e), 'err', 7000);
      return false;
    } finally {
      renderPrinter();
    }
  }

  function gantiPrinter() {
    const isi = h('div', { class: 'stack' });
    const cara = segmented({
      options: [{ value: 'bt', label: 'Bluetooth langsung' }, { value: 'rawbt', label: 'Lewat RawBT' }],
      value: printerMode(),
      label: 'Cara mencetak',
      onChange: async (v) => {
        await setPrinterMode(v);
        renderIsi();
        renderPrinter();
      },
    });
    function renderIsi() {
      if (printerMode() === 'rawbt') {
        isi.replaceChildren(
          h('p', { class: 'sheet__msg' }, 'Pasang aplikasi gratis RawBT dari Play Store, buka RawBT lalu pilih printer Bluetooth sekali saja. Setiap Cetak struk, struk dikirim ke RawBT dan langsung tercetak.'),
          h('a', { class: 'btn btn-secondary btn--block', href: 'https://play.google.com/store/apps/details?id=ru.a402d.rawbtprinter', target: '_blank', rel: 'noopener' }, 'Buka RawBT di Play Store'));
        return;
      }
      isi.replaceChildren(...[
        h('p', { class: 'sheet__msg' }, btSupported()
          ? 'Nyalakan printer, lalu pilih printernya dari daftar. Printer ini dipakai untuk semua struk.'
          : 'HP atau browser ini tidak mendukung Bluetooth langsung. Pilih "Lewat RawBT".'),
        h('button', {
          type: 'button',
          class: 'btn btn-primary btn--block',
          disabled: !btSupported(),
          onclick: async () => { if (await pilihPrinter()) s.close(); },
        }, icon('printer', 22), printerName() ? 'Pilih printer lain' : 'Pilih printer'),
        printerName() ? h('button', {
          type: 'button',
          class: 'btn-link btn-link--danger',
          onclick: async () => {
            await forgetPrinter();
            renderIsi();
            renderPrinter();
            toast('Printer dilupakan', 'info');
          },
        }, `Lupakan ${printerName()}`) : null].filter(Boolean));
    }
    renderIsi();
    const s = sheet({
      title: 'Ganti printer',
      body: h('div', { class: 'stack' }, h('div', { class: 'field' }, h('span', { class: 'field__label' }, 'Cara mencetak'), cara.el), isi),
    });
  }

  const kartuPrinter = h('section', { class: 'card stack' },
    h('div', { class: 'spread' }, h('h2', { class: 'card__title' }, 'Printer struk'), chipSlot),
    teksPrinter,
    sambungLagi,
    h('div', { class: 'grid-2' }, tesBtn, gantiBtn));
  offs.push(onPrinter(renderPrinter));
  renderPrinter();

  // ---- Simpan ke Google Sheets ----
  const teksSync = h('p');
  const kirimBtn = h('button', { type: 'button', class: 'btn btn-outline btn--block', onclick: () => syncNow() }, 'Kirim sekarang');
  function renderSync() {
    const n = state.outbox.length;
    const last = state.meta.lastSyncAt;
    const kapan = last ? (localDate(new Date(last)) === localDate() ? `pukul ${fmtTime(last)}` : fmtRelative(last)) : '';
    if (!isConfigured()) {
      teksSync.textContent = `Belum terhubung ke Google Sheets. ${n ? `${n} perubahan tersimpan aman di HP ini. ` : ''}Minta admin mengisi Koneksi Sheets di Pengaturan admin.`;
    } else if (syncState.running) {
      teksSync.textContent = 'Sedang mengirim ke Google Sheets…';
    } else {
      const s = describeStatus();
      const dasar = last ? `Terakhir terkirim ${kapan}.` : 'Belum pernah terkirim.';
      if (s.tone === 'err') teksSync.textContent = `${dasar} Pengiriman terakhir gagal: ${syncState.message}. ${n} perubahan menunggu, aman di HP ini.`;
      else if (n) teksSync.textContent = `${dasar} ${n} perubahan menunggu dikirim, aman di HP ini.`;
      else teksSync.textContent = `${dasar} Semua data aman.`;
    }
    kirimBtn.disabled = !isConfigured() || syncState.running;
    kirimBtn.textContent = syncState.running ? 'Mengirim…' : 'Kirim sekarang';
  }
  offs.push(onSync(renderSync), onChange(renderSync));
  renderSync();
  const kartuSync = h('section', { class: 'card stack' }, h('h2', { class: 'card__title' }, 'Simpan ke Google Sheets'), teksSync, kirimBtn);

  // ---- Versi ----
  const versi = h('p', { class: 'credit__ver t-center' }, 'Versi …');
  appVersion().then((v) => { versi.textContent = v ? `Versi ${v}` : 'Versi belum diketahui'; });

  return {
    title: 'Pengaturan',
    el: h('div', { class: 'stack narrow' },
      kartuUkuran,
      kartuPrinter,
      kartuSync,
      h('div', { class: 'card card--flush' },
        menuRow({ href: '#/admin', iconName: 'lock', tone: 'muted', label: 'Pengaturan admin', sub: 'Koneksi Sheets, ganti PIN · butuh PIN' })),
      versi),
    destroy: () => offs.forEach((f) => f()),
  };
}
