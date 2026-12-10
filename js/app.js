// Titik awal aplikasi: navigasi antar layar, bilah atas (judul + chip status), mode offline.
//
// Setiap layar adalah fungsi yang mengembalikan:
//   { el, title, back?: '#/…' (tujuan tombol kembali),
//     chips?: ['printer', 'sync'] (chip status di bilah atas, sesuai mockup), destroy?() }

import { init, onChange } from './store.js';
import { startAutoSync, onSync, describeStatus } from './sync.js';
import { h, closeAllSheets, applyUkuran, getUkuran, chipStatus, toast } from './ui.js';
import { initPrinter } from './printer.js';
import { printerChip } from './struk-ui.js';
import { catatLayar, kembaliKe } from './nav.js';
import { MODE_UJI, DB_NAME } from './db.js';
import { HomeScreen } from './screens/home.js';
import { KasirScreen } from './screens/kasir.js';
import { SelesaiScreen } from './screens/selesai.js';
import { BarangBaruScreen, UbahBarangScreen } from './screens/barang.js';
import { UpdateStokScreen } from './screens/stok.js';
import { RiwayatScreen } from './screens/riwayat.js';
import { BonScreen } from './screens/bon.js';
import { SettingsScreen } from './screens/settings.js';
import { AdminScreen } from './screens/admin.js';
import { GayaScreen } from './screens/gaya.js';

const routes = {
  '': HomeScreen,
  kasir: KasirScreen,
  selesai: SelesaiScreen,
  'barang-baru': BarangBaruScreen,
  'ubah-barang': UbahBarangScreen,
  stok: UpdateStokScreen,
  riwayat: RiwayatScreen,
  bon: BonScreen,
  pengaturan: SettingsScreen,
  admin: AdminScreen,
  gaya: GayaScreen,
  // Alamat lama (versi 1.x) tetap bisa dibuka.
  input: BarangBaruScreen,
  update: UbahBarangScreen,
};

const topbar = document.getElementById('topbar');
const view = document.getElementById('view');
const titleEl = document.getElementById('page-title');
const backBtn = document.getElementById('btn-back');
const chipsEl = document.getElementById('topbar-chips');
let current = null;
let printer = null;
const syncChipWrap = h('span');
let showSync = false;

export function parseRoute(hash = location.hash) {
  const path = hash.replace(/^#\/?/, '').split('?')[0];
  const [name, ...rest] = path.split('/');
  return { name, param: rest.length ? decodeURIComponent(rest.join('/')) : '' };
}

function route() {
  const hash = location.hash || '#/';
  const { name, param } = parseRoute(hash);
  catatLayar(hash);

  const Screen = routes[name] || HomeScreen;
  closeAllSheets();
  try {
    current?.destroy?.();
  } catch (e) {
    console.error(e);
  }
  printer?.destroy?.();
  printer = null;
  document.documentElement.style.setProperty('--bar-h', '0px');
  try {
    current = Screen(param);
  } catch (e) {
    console.error(e);
    current = {
      title: 'Ada masalah',
      el: h('div', { class: 'card stack' },
        h('p', { class: 't-bold' }, 'Layar ini tidak bisa dibuka.'),
        h('p', { class: 't-muted' }, String(e?.message || e)),
        h('a', { class: 'btn btn-secondary', href: '#/' }, 'Kembali ke beranda')),
    };
  }
  view.replaceChildren(current.el);

  const isHome = Screen === HomeScreen;
  topbar.classList.toggle('topbar--home', isHome);
  titleEl.replaceChildren(isHome ? h('img', { class: 'topbar__logo', src: 'icons/logo-jaya-tani.png', alt: 'Toko Jaya Tani' }) : current.title);
  document.title = (MODE_UJI ? '[UJI] ' : '') + (isHome ? 'Jaya Tani Kasir' : `${current.title} · Jaya Tani Kasir`);
  backBtn.hidden = isHome;
  const chips = isHome ? ['sync'] : current.chips || [];
  showSync = chips.includes('sync');
  if (chips.includes('printer')) printer = printerChip();
  renderChips();
  window.scrollTo(0, 0);
}

function goBack() {
  kembaliKe(current?.back || '#/');
}

function renderChips() {
  // Salinan uji selalu bertanda agar tidak tertukar dengan aplikasi toko.
  const uji = MODE_UJI ? [chipStatus({ text: 'Uji', tone: 'warn', compact: true, title: 'Salinan uji: data terpisah dari aplikasi toko' })] : [];
  chipsEl.replaceChildren(...uji, ...(printer ? [printer.el] : []), ...(showSync ? [syncChipWrap] : []));
}

const TONE = { ok: 'ok', warn: 'warn', err: 'error', busy: 'warn', idle: 'warn' };
function updateSyncChip() {
  const s = describeStatus();
  // Di layar dengan dua chip (Kasir), teks dibuat pendek.
  const two = !!printer;
  const short = two && s.tone === 'ok' ? 'Online' : s.short;
  syncChipWrap.replaceChildren(chipStatus({
    text: short,
    tone: TONE[s.tone] || 'warn',
    busy: s.tone === 'busy',
    compact: two,
    href: '#/pengaturan',
    title: s.long + (s.detail ? ` — ${s.detail}` : ''),
  }));
}

function registerSW() {
  if (!('serviceWorker' in navigator)) return;
  // Versi baru langsung aktif di latar belakang; pengguna cukup memuat ulang.
  const hadController = !!navigator.serviceWorker.controller;
  let shown = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || shown) return;
    shown = true;
    toast(h('span', { class: 'toast__text' }, 'Versi baru aplikasi sudah siap. ',
      h('button', { type: 'button', class: 'toast__btn', onclick: () => location.reload() }, 'Muat ulang')), 'ok', 0);
  });
  navigator.serviceWorker
    .register('sw.js')
    .then((r) => {
      if (r.waiting) r.waiting.postMessage('SKIP_WAITING'); // versi lama yang masih menunggu
    })
    .catch((e) => console.warn('Service worker gagal didaftarkan:', e));
}

async function boot() {
  // Saat pembaruan, halaman lama (index.html versi sebelumnya) bisa sempat bertemu kode baru.
  // Muat ulang sekali agar halaman dan kode berasal dari versi yang sama.
  if (!topbar || !chipsEl) {
    let sudah = false;
    try {
      sudah = sessionStorage.getItem('jt-muat-ulang') === '1';
      sessionStorage.setItem('jt-muat-ulang', '1');
    } catch { /* abaikan */ }
    if (!sudah) location.reload();
    return;
  }
  try { sessionStorage.removeItem('jt-muat-ulang'); } catch { /* abaikan */ }
  applyUkuran(getUkuran());
  const params = new URLSearchParams(location.search);
  // Mode uji lokal: ?mock memakai tiruan Apps Script di browser (folder dev/).
  if (params.has('mock')) {
    if (params.has('reset')) {
      // ?mock&reset: mulai dari kosong (hapus data uji di browser ini).
      try { localStorage.removeItem('jaya-tani-mock-book'); } catch { /* abaikan */ }
      await new Promise((r) => {
        const q = indexedDB.deleteDatabase(DB_NAME);
        q.onsuccess = q.onerror = q.onblocked = () => r();
      });
      params.delete('reset');
      history.replaceState(null, '', `${location.pathname}?${params}${location.hash}`);
    }
    try {
      await import('../dev/mock-backend.js');
    } catch (e) {
      console.error('Mock gagal dimuat', e);
    }
  }
  try {
    await init();
  } catch (e) {
    view.replaceChildren(
      h('div', { class: 'card stack' },
        h('p', { class: 't-bold' }, 'Penyimpanan di HP ini tidak bisa dibuka.'),
        h('p', null, String(e?.message || e)),
        h('p', { class: 't-muted' }, 'Pastikan tidak memakai mode penyamaran (incognito), lalu muat ulang.')),
    );
    return;
  }
  // Uji lokal saja (?mock&demo=layar): isi data contoh untuk tangkapan layar.
  const demo = params.has('mock') && params.get('demo') ? await import('../dev/demo.js').catch(() => null) : null;
  if (demo) await demo.seed(params.get('demo'));
  backBtn.addEventListener('click', goBack);
  window.addEventListener('hashchange', route);
  route();
  if (demo) demo.act(params.get('demo'));
  updateSyncChip();
  onSync(updateSyncChip);
  onChange(updateSyncChip);
  window.addEventListener('online', updateSyncChip);
  window.addEventListener('offline', updateSyncChip);
  window.addEventListener('hashchange', updateSyncChip);
  startAutoSync();
  initPrinter(); // sambungkan kembali printer yang pernah dipilih (bila browser mengizinkan)
  registerSW();
  navigator.storage?.persist?.().catch(() => {});
}

boot();
