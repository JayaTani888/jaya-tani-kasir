// Pengaturan admin (#/admin), di balik PIN. Belum ada mockup: disusun dari komponen DESIGN.md.
// Isi: koneksi Google Sheets, PIN admin, struk, scan barang (kamera + AI online), info HP ini.

import { h, icon, field, segmented, note, sheet, toast, confirmSheet } from '../ui.js';
import { state, setMeta, onChange, activeItems, fotoList, pinsReady, setUserPin, peranLabel, verifyPin } from '../store.js';
import { callApi, syncNow, isConfigured, NetError, aiOnlineAktif } from '../sync.js';
import { strukSettings, STRUK_DEFAULT } from '../struk.js';
import { askPin, PIN_PANJANG } from '../admin.js';
import { kembaliKe } from '../nav.js';
import { MODE_UJI, DB_NAME } from '../db.js';
import { appVersion } from '../version.js';

const BUKA_MS = 5 * 60 * 1000; // setelah PIN benar, halaman ini terbuka 5 menit
let bukaSampai = 0;
let peranBuka = null;

export function AdminScreen() {
  const wrap = h('div', { class: 'stack narrow' }, h('p', { class: 'loading' }, 'Menunggu PIN admin…'));
  let offs = [];
  let alive = true;

  (async () => {
    if (pinsReady() && !(Date.now() < bukaSampai && peranBuka)) {
      const r = await askPin({ untuk: 'Pengaturan admin' });
      if (!alive) return;
      if (!r) {
        kembaliKe('#/pengaturan');
        return;
      }
      peranBuka = r;
      bukaSampai = Date.now() + BUKA_MS;
    }
    render(pinsReady() ? peranBuka : null);
  })();

  function render(role) {
    // ---- Koneksi Google Sheets ----
    const url = field({ label: 'URL Web App (berakhiran /exec)', value: state.meta.apiUrl || '', inputmode: 'url', placeholder: 'https://script.google.com/…/exec' });
    const key = field({ label: 'Kunci API', value: state.meta.apiKey || '', hint: 'Ada di spreadsheet: menu Jaya Tani Kasir → Tampilkan kunci API.' });
    const hasil = h('div', { role: 'status' });
    const tesBtn = h('button', { type: 'button', class: 'btn btn-primary btn--block' }, 'Simpan & tes koneksi');
    tesBtn.addEventListener('click', async () => {
      url.setError(null);
      key.setError(null);
      const u = url.raw;
      const k = key.raw;
      let bad = false;
      if (!u) {
        url.setError('Isi URL Web App');
        bad = true;
      } else if (!/^https:\/\/script\.google\.com\/.+\/exec$/.test(u) && !u.startsWith('mock://')) {
        url.setError('Salin URL Web App dari Apps Script: diawali https://script.google.com/ dan berakhiran /exec');
        bad = true;
      }
      if (!k) {
        key.setError('Isi kunci API');
        bad = true;
      }
      if (bad) return;
      tesBtn.disabled = true;
      await setMeta('apiUrl', u);
      await setMeta('apiKey', k);
      hasil.replaceChildren(h('p', { class: 'row' }, h('span', { class: 'spin' }), 'Menghubungi spreadsheet…'));
      try {
        const r = await callApi({ action: 'ping', key: k }, { url: u, timeout: 30000 });
        hasil.replaceChildren(note(`Terhubung ke spreadsheet "${r.nama}". Data dikirim otomatis.`, 'ok', 'check'));
        syncNow();
      } catch (e) {
        hasil.replaceChildren(note(`Tersimpan, tetapi belum bisa terhubung: ${e.message}`, 'danger', 'alert'));
        if (e instanceof NetError && !u.startsWith('mock://')) {
          hasil.append(h('div', { class: 'stack stack--xs t-sm' },
            h('b', null, 'Yang biasanya jadi penyebab:'),
            h('p', null, '1. Di Apps Script → Terapkan → Kelola deployment → Edit: "Yang memiliki akses" harus Siapa saja.'),
            h('p', null, '2. Setelah kode diubah, pilih Versi: Versi baru lalu Terapkan.'),
            h('p', null, '3. Fungsi "setup" sudah dijalankan dan izin akses sudah diberikan.'),
            h('a', { href: u, target: '_blank', rel: 'noopener' }, 'Tes: buka URL ini di tab baru (yang benar menampilkan "Penghubung aktif")')));
        }
      } finally {
        tesBtn.disabled = false;
      }
    });
    const kartuKoneksi = h('section', { class: 'card stack' },
      h('h2', { class: 'card__title' }, 'Koneksi Google Sheets'),
      url.el, key.el, tesBtn, hasil);

    // ---- PIN admin ----
    const p = state.meta.pins || {};
    const pinInfo = h('dl', { class: 'kv' },
      h('dt', null, 'adm. dev'), h('dd', null, p.dev ? 'Sudah diatur' : 'Belum diatur'),
      h('dt', null, 'adm. user'), h('dd', null, p.user ? 'Sudah diatur' : 'Belum diatur'));
    const kartuPin = h('section', { class: 'card stack' },
      h('h2', { class: 'card__title' }, 'PIN admin'),
      role ? h('p', { class: 't-sm t-muted' }, `Dibuka oleh ${peranLabel(role)}.`) : note('PIN admin belum diatur, jadi halaman ini masih terbuka untuk siapa saja. Atur PIN dari spreadsheet.'),
      pinInfo,
      h('p', { class: 't-sm' }, `PIN ${PIN_PANJANG} angka diatur dari spreadsheet: menu Jaya Tani Kasir → Atur PIN. Setelah itu tekan Kirim sekarang di Pengaturan agar HP ini menerima PIN baru.`),
      role === 'dev' ? h('button', { type: 'button', class: 'btn btn-outline btn--block', onclick: gantiPinUser }, icon('lock', 20), 'Ganti PIN adm. user') : null);

    // ---- Struk ----
    const ss = strukSettings();
    const fToko = field({ label: 'Nama toko di struk', value: ss.namaToko });
    const fAlamat = field({ label: 'Alamat (boleh kosong)', value: ss.alamat });
    const fTelp = field({ label: 'No. telp toko (boleh kosong)', type: 'tel', inputmode: 'tel', value: ss.telp });
    const fPesan = field({ label: 'Pesan di bawah struk (boleh kosong)', value: ss.pesan });
    const kertas = segmented({
      options: [{ value: 32, label: 'Kertas 58 mm' }, { value: 48, label: 'Kertas 80 mm' }],
      value: Number(ss.lebar) === 48 ? 48 : 32,
      label: 'Ukuran kertas',
    });
    const kartuStruk = h('section', { class: 'card stack' },
      h('h2', { class: 'card__title' }, 'Struk'),
      fToko.el, fAlamat.el, fTelp.el, fPesan.el,
      h('div', { class: 'field' }, h('span', { class: 'field__label' }, 'Ukuran kertas printer'), kertas.el),
      h('button', {
        type: 'button',
        class: 'btn btn-outline btn--block',
        onclick: async () => {
          await setMeta('struk', {
            namaToko: fToko.raw || STRUK_DEFAULT.namaToko, alamat: fAlamat.raw, telp: fTelp.raw, pesan: fPesan.raw, lebar: kertas.value,
          });
          toast('Pengaturan struk tersimpan', 'ok');
        },
      }, 'Simpan pengaturan struk'),
      h('p', { class: 't-xs t-faint' }, 'Pengaturan struk tersimpan di HP ini saja.'));

    // ---- Scan barang ----
    const scanInfo = h('dl', { class: 'kv' });
    const aiTeks = h('p', { class: 't-sm' });
    const pakaiAi = segmented({
      options: [{ value: true, label: 'Ya' }, { value: false, label: 'Tidak' }],
      value: state.meta.aiPakai !== false,
      label: 'Pakai AI online',
      onChange: async (v) => {
        await setMeta('aiPakai', v);
        renderScan();
      },
    });
    const siapBtn = h('button', { type: 'button', class: 'btn btn-outline btn--block' }, 'Siapkan pengenal untuk offline');
    siapBtn.addEventListener('click', async () => {
      siapBtn.disabled = true;
      siapBtn.textContent = 'Mengunduh pengenal (±14 MB)…';
      try {
        const m = await import('../scan/pengenal.js');
        await m.siapkanPengenal();
        toast('Pengenal siap. Scan bisa dipakai tanpa internet.', 'ok', 3500);
      } catch (e) {
        toast(`Pengenal belum bisa diunduh: ${e.message || e}`, 'err', 6000);
      } finally {
        siapBtn.disabled = false;
        siapBtn.textContent = 'Siapkan pengenal untuk offline';
        renderScan();
      }
    });
    function renderScan() {
      const fotos = fotoList();
      const nBarang = new Set(fotos.map((f) => f.itemId)).size;
      const ai = state.meta.ai || {};
      scanInfo.replaceChildren(
        h('dt', null, 'Foto contoh'), h('dd', null, `${fotos.length} foto untuk ${nBarang} barang`),
        h('dt', null, 'Pengenal di HP'), h('dd', null, state.meta.pengenalSiap ? 'Siap (bisa offline)' : 'Belum diunduh'),
        h('dt', null, 'AI online'), h('dd', null, ai.aktif ? `Aktif · ${ai.model || 'Gemini'}` : 'Belum diatur'));
      aiTeks.textContent = ai.aktif
        ? `Bila HP tidak yakin dan ada internet, foto dikirim ke AI Google Gemini lewat spreadsheet. Gratis dengan batas harian dari Google. ${aiOnlineAktif() ? '' : 'Sekarang dimatikan di HP ini.'}`
        : 'AI online belum diatur. Di spreadsheet: menu Jaya Tani Kasir → Atur AI pengenal barang (Gemini), tempel kunci API dari Google AI Studio. Tanpa AI online, scan tetap jalan memakai foto contoh.';
    }
    renderScan();
    const kartuScan = h('section', { class: 'card stack' },
      h('h2', { class: 'card__title' }, 'Scan barang (kamera)'),
      scanInfo,
      aiTeks,
      h('div', { class: 'field' }, h('span', { class: 'field__label' }, 'Pakai AI online bila HP tidak yakin?'), pakaiAi.el),
      siapBtn,
      h('p', { class: 't-xs t-faint' }, 'Foto contoh tiap barang ditambahkan di formulir barang (Ubah data barang → pilih barang → Foto untuk scan kamera).'));

    // ---- HP ini ----
    const code = state.meta.deviceCode || '-';
    const versi = h('dd', null, '…');
    appVersion().then((v) => { versi.textContent = v || 'belum diketahui'; });
    const nBarang = h('dd');
    const nTunggu = h('dd');
    const updHp = () => {
      nBarang.textContent = String(activeItems().length);
      nTunggu.textContent = String(state.outbox.length);
    };
    updHp();
    const kartuHp = h('section', { class: 'card stack' },
      h('h2', { class: 'card__title' }, 'HP ini'),
      h('dl', { class: 'kv' },
        h('dt', null, 'Kode HP'), h('dd', null, code),
        h('dt', null, 'Barang'), nBarang,
        h('dt', null, 'Menunggu dikirim'), nTunggu,
        h('dt', null, 'Versi aplikasi'), versi),
      h('p', { class: 't-xs t-faint' }, `Kode HP dipakai di nomor transaksi, mis. 261211-${code}-001. Sebutkan versi aplikasi saat melapor masalah ke adm. dev.`),
      MODE_UJI ? h('button', { type: 'button', class: 'btn btn-danger btn--block', onclick: hapusDataUji }, icon('trash', 20), 'Hapus data uji di HP ini') : null);

    offs.push(onChange(() => {
      updHp();
      renderScan();
    }));
    wrap.replaceChildren(kartuKoneksi, kartuPin, kartuStruk, kartuScan, kartuHp);
  }

  // Khusus salinan uji: hapus data uji saja. (Jangan hapus "data situs" github.io di Chrome,
  // karena itu ikut menghapus data aplikasi toko.)
  async function hapusDataUji() {
    const ok = await confirmSheet(
      'Semua data salinan uji di HP ini (barang, transaksi uji, foto, pengenal) dihapus. Data aplikasi toko dan spreadsheet tidak tersentuh.',
      { title: 'Hapus data uji?', okText: 'Hapus data uji', okClass: 'btn-danger' },
    );
    if (!ok || !MODE_UJI) return;
    for (const k of await caches.keys()) if (k.startsWith('jaya-tani-kasir-uji-')) await caches.delete(k);
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg && /-uji\/$/.test(new URL(reg.scope).pathname)) await reg.unregister();
    const { openDB } = await import('../db.js');
    (await openDB()).close();
    await new Promise((r) => {
      const q = indexedDB.deleteDatabase(DB_NAME);
      q.onsuccess = q.onerror = q.onblocked = () => r();
    });
    toast('Data uji dihapus', 'ok');
    setTimeout(() => location.replace(location.pathname), 600);
  }

  // adm. dev mengganti PIN adm. user (dicek ulang di spreadsheet dengan PIN adm. dev).
  function gantiPinUser() {
    const pinField = (label) => {
      const f = field({ label, type: 'password', inputmode: 'numeric', maxlength: PIN_PANJANG, autocomplete: 'off' });
      f.input.addEventListener('input', () => { f.input.value = f.input.value.replace(/\D/g, '').slice(0, PIN_PANJANG); });
      return f;
    };
    const dev = pinField('PIN adm. dev (PIN Anda)');
    const baru = pinField(`PIN baru adm. user (${PIN_PANJANG} angka)`);
    const ulang = pinField('Ulangi PIN baru');
    sheet({
      title: 'Ganti PIN adm. user',
      sub: 'Berlaku langsung di HP ini, lalu dikirim ke spreadsheet.',
      body: h('div', { class: 'stack' }, dev.el, baru.el, ulang.el),
      actions: [
        { label: 'Batal', class: 'btn-secondary' },
        {
          label: 'Simpan PIN',
          class: 'btn-primary',
          onClick: async () => {
            [dev, baru, ulang].forEach((f) => f.setError(null));
            const re = new RegExp(`^\\d{${PIN_PANJANG}}$`);
            if (!re.test(dev.raw)) {
              dev.setError(`Isi ${PIN_PANJANG} angka PIN adm. dev`);
              return false;
            }
            if ((await verifyPin(dev.raw, ['dev'])) !== 'dev') {
              dev.setError('PIN adm. dev salah');
              return false;
            }
            if (!re.test(baru.raw)) {
              baru.setError(`PIN harus tepat ${PIN_PANJANG} angka`);
              return false;
            }
            if (baru.raw !== ulang.raw) {
              ulang.setError('Tidak sama dengan PIN baru');
              return false;
            }
            await setUserPin(baru.raw, dev.raw);
            syncNow();
            toast('PIN adm. user diganti', 'ok', 3500);
            return true;
          },
        },
      ],
    });
  }

  return {
    title: 'Pengaturan admin',
    back: '#/pengaturan',
    el: wrap,
    destroy() {
      alive = false;
      offs.forEach((f) => f());
      offs = [];
    },
  };
}
