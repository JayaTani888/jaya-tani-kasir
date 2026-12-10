// PIN admin 6 angka: adm. user (pengguna) dan adm. dev (pengembang). DESIGN.md bagian 6 "PIN admin".
// PIN diatur dari spreadsheet (menu Jaya Tani Kasir → Atur PIN). Aplikasi hanya menyimpan
// "sidik" PIN (hash) sehingga PIN bisa diperiksa walau sedang offline.

import { h, sheet, segmented, keypad } from './ui.js';
import { verifyPin, pinsReady, state } from './store.js';

const PANJANG = 6;
let salah = 0;
let kunciSampai = 0;

/**
 * Minta PIN admin. Hasil: 'dev' | 'user' bila benar, null bila ditutup.
 * untuk: teks tujuan, mis. "batalkan transaksi 21.30".
 */
export function askPin({ untuk = '', roles = ['user', 'dev'] } = {}) {
  return new Promise((resolve) => {
    if (!pinsReady()) {
      sheet({
        title: 'PIN admin belum diatur',
        sub: untuk ? `Untuk: ${untuk}` : null,
        body: h('p', { class: 'sheet__msg' },
          'Atur PIN 6 angka dulu dari spreadsheet: menu ', h('b', null, 'Jaya Tani Kasir → Atur PIN adm. user / adm. dev'),
          '. Lalu buka Pengaturan dan tekan ', h('b', null, 'Kirim sekarang'), '.'),
        actions: [{ label: 'Tutup', class: 'btn-primary' }],
        onClose: () => resolve(null),
      });
      return;
    }
    let pin = '';
    let diterima = null;
    const pilihan = roles.map((r) => ({ value: r, label: r === 'dev' ? 'adm. dev' : 'adm. user' }));
    const awal = roles.includes(state.meta.peranTerakhir) ? state.meta.peranTerakhir : roles[0];
    const role = roles.length > 1 ? segmented({ options: pilihan, value: awal, label: 'Siapa', onChange: () => reset() }) : null;
    const dots = h('div', { class: 'pin-dots', 'aria-hidden': 'true' }, Array.from({ length: PANJANG }, () => h('span', { class: 'pin-dots__dot' })));
    const msg = h('p', { class: 'pin-msg', 'aria-live': 'polite' }, `Ketik ${PANJANG} angka`);
    const lanjut = h('button', { type: 'button', class: 'btn btn-primary btn--block', disabled: true }, 'Lanjutkan');
    const catatan = h('p', { class: 'field__hint t-center' }, 'Perubahan dicatat di Sheets bersama nama admin dan waktunya.');

    const peran = () => (role ? role.value : roles[0]);
    function render() {
      [...dots.children].forEach((d, i) => d.classList.toggle('is-on', i < pin.length));
    }
    function setMsg(text, tone = '') {
      msg.textContent = text;
      msg.className = `pin-msg ${tone ? `pin-msg--${tone}` : ''}`.trim();
    }
    function reset() {
      pin = '';
      diterima = null;
      lanjut.disabled = true;
      dots.classList.remove('pin-dots--err');
      setMsg(`Ketik ${PANJANG} angka`);
      render();
    }
    async function periksa() {
      if (Date.now() < kunciSampai) {
        setMsg(`Terlalu banyak salah. Tunggu ${Math.ceil((kunciSampai - Date.now()) / 1000)} detik.`, 'err');
        setTimeout(reset, 1500);
        return;
      }
      const r = await verifyPin(pin, [peran()]);
      if (r) {
        salah = 0;
        diterima = r;
        lanjut.disabled = false;
        setMsg('PIN diterima', 'ok');
        lanjut.focus();
        return;
      }
      salah++;
      if (salah >= 5) {
        kunciSampai = Date.now() + 60000;
        salah = 0;
      }
      dots.classList.add('pin-dots--err');
      setMsg('PIN salah. Coba lagi.', 'err');
      catatan.textContent = 'PIN harus 6 angka. PIN lama (bukan 6 angka) tidak berlaku lagi: atur ulang lewat menu spreadsheet Jaya Tani Kasir → Atur PIN.';
      setTimeout(() => { if (!diterima) reset(); }, 900);
    }
    function tekan(k) {
      if (diterima) return;
      if (k === '⌫') {
        pin = pin.slice(0, -1);
        dots.classList.remove('pin-dots--err');
        setMsg(`Ketik ${PANJANG} angka`);
      } else if (pin.length < PANJANG) {
        pin += k;
      }
      render();
      if (pin.length === PANJANG) periksa();
    }
    const pad = keypad({ keys: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'], onKey: tekan, pin: true });
    function onKey(e) {
      if (/^\d$/.test(e.key)) tekan(e.key);
      else if (e.key === 'Backspace') tekan('⌫');
      else if (e.key === 'Enter' && diterima) lanjut.click();
    }
    document.addEventListener('keydown', onKey);
    const s = sheet({
      title: 'Masukkan PIN admin',
      sub: untuk ? `Untuk: ${untuk}` : null,
      body: h('div', { class: 'stack' }, role ? role.el : null, dots, msg, pad, lanjut, catatan),
      onClose: () => {
        document.removeEventListener('keydown', onKey);
        resolve(diterima && s.dipakai ? diterima : null);
      },
    });
    lanjut.addEventListener('click', () => {
      if (!diterima) return;
      s.dipakai = true;
      state.meta.peranTerakhir = diterima;
      s.close('ok');
    });
  });
}

export const PIN_PANJANG = PANJANG;
