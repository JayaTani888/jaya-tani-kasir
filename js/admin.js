// PIN admin: adm. dev (pengembang) dan adm. user (pengguna).
// PIN diatur dari spreadsheet (menu Jaya Tani Kasir → Atur PIN). Aplikasi hanya
// menyimpan "sidik" PIN (hash) sehingga bisa memeriksa PIN walau sedang offline.

import { h, textField, toast, modal } from './ui.js';
import { verifyPin, pinsReady, peranLabel, setUserPin, state, onChange } from './store.js';
import { scheduleSync } from './sync.js';

let salah = 0;
let kunciSampai = 0;

function pinField(label) {
  const f = textField({ label, type: 'password', enterkeyhint: 'done' });
  f.input.setAttribute('inputmode', 'numeric');
  f.input.setAttribute('autocomplete', 'off');
  f.input.classList.add('pin-input');
  return f;
}

/**
 * Minta PIN admin. Hasil: 'dev' | 'user' bila benar, null bila dibatalkan.
 * roles: peran yang diterima (default keduanya).
 */
export function askPin({ title = 'Masukkan PIN admin', note = '', roles = ['dev', 'user'] } = {}) {
  return new Promise((resolve) => {
    if (!pinsReady()) {
      modal({
        title: 'PIN admin belum diatur',
        body: h('p', { class: 'modal-msg' },
          'Atur PIN dulu dari spreadsheet: menu ', h('b', null, 'Jaya Tani Kasir → Atur PIN adm. dev / adm. user'),
          ', lalu tekan ', h('b', null, 'Sinkron sekarang'), ' di aplikasi.'),
        actions: [{ label: 'Tutup', class: 'btn-save' }],
        onClose: () => resolve(null),
      });
      return;
    }
    const f = pinField('PIN');
    let ok = null;
    const submit = async () => {
      if (Date.now() < kunciSampai) {
        f.setError(`Terlalu banyak salah. Coba lagi dalam ${Math.ceil((kunciSampai - Date.now()) / 1000)} detik.`);
        return false;
      }
      const role = await verifyPin(f.value, roles);
      if (!role) {
        salah++;
        if (salah >= 5) {
          kunciSampai = Date.now() + 60000;
          salah = 0;
        }
        f.setError('PIN salah');
        f.input.select();
        return false;
      }
      salah = 0;
      ok = role;
      return true;
    };
    f.input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        m.el.querySelector('.actions .btn-save')?.click();
      }
    });
    const m = modal({
      title,
      body: h('div', { class: 'form' }, note ? h('p', { class: 'modal-msg' }, note) : null, f.el),
      actions: [
        { label: 'Batal', class: 'btn-cancel' },
        { label: 'Lanjut', class: 'btn-save', onClick: submit },
      ],
      onClose: () => resolve(ok),
    });
  });
}

/** Bagian "Admin" di Pengaturan: status PIN + adm. dev mengganti PIN adm. user. */
export function adminSection(offs = []) {
  const st = h('div', { class: 'muted small' });
  const upd = () => {
    const p = state.meta.pins || {};
    st.replaceChildren(
      h('div', null, 'PIN adm. dev: ', h('b', null, p.dev ? 'sudah diatur' : 'belum diatur')),
      h('div', null, 'PIN adm. user: ', h('b', null, p.user ? 'sudah diatur' : 'belum diatur')),
    );
  };
  upd();
  offs.push(onChange(upd));
  const btn = h('button', {
    type: 'button',
    class: 'btn btn-ghost btn-sm',
    onclick: async () => {
      const role = await askPin({ title: 'PIN adm. dev', note: 'Hanya adm. dev yang bisa mengganti PIN adm. user.', roles: ['dev'] });
      if (!role) return;
      const a = pinField('PIN baru adm. user (4–8 angka)');
      const b = pinField('Ulangi PIN baru');
      // PIN dev dibutuhkan server untuk memastikan perubahan sah.
      const devF = pinField('PIN adm. dev (sekali lagi)');
      modal({
        title: 'Ganti PIN adm. user',
        body: h('div', { class: 'form' }, a.el, b.el, devF.el),
        actions: [
          { label: 'Batal', class: 'btn-cancel' },
          {
            label: 'Simpan',
            class: 'btn-save',
            onClick: async () => {
              const pin = a.raw;
              if (!/^\d{4,8}$/.test(pin)) { a.setError('PIN harus 4–8 angka'); return false; }
              if (pin !== b.raw) { b.setError('PIN tidak sama'); return false; }
              if ((await verifyPin(devF.raw, ['dev'])) !== 'dev') { devF.setError('PIN adm. dev salah'); return false; }
              await setUserPin(pin, devF.raw);
              scheduleSync(500);
              toast('PIN adm. user diganti', 'ok');
              return true;
            },
          },
        ],
      });
    },
  }, 'Ganti PIN adm. user');
  return h('section', { class: 'card form' },
    h('h2', null, 'Admin'),
    h('p', { class: 'muted small' }, 'PIN admin dipakai untuk membatalkan/mengubah transaksi dan bon. PIN adm. dev diatur dari spreadsheet (menu Jaya Tani Kasir → Atur PIN).'),
    st,
    h('div', { class: 'actions start' }, btn));
}

export { peranLabel };
