// Layar Kasir (DESIGN.md bagian 6, mockup Kasir.dc.html).
// Cari barang (atau kamera) → kartu barang → Tambah ke belanja → pilih cara bayar → Selesai.

import {
  h, icon, nid, searchBox, segmented, stepper, field, choiceGrid, keypad, summary, empty,
  sheet, confirmSheet, toast, trackBar,
} from '../ui.js';
import { state, setMeta, getStok, saveTransaksi, onChange, itemName, pelangganLama } from '../store.js';
import { rp, fmtNum, round, norm, variantLabel, satuan, kapital, stokText } from '../format.js';
import { scheduleSync } from '../sync.js';
import { cariBarang, barisBarang } from '../cari.js';

const unitOf = (it, mode) => satuan((mode === 'kemasan' ? it.kemasan : mode === 'ecer' ? it.bentukEcer : it.ukuran) || '');
const priceOf = (it, mode) => Number(mode === 'kemasan' ? it.hargaKemasan : mode === 'ecer' ? it.hargaEcer : it.harga) || 0;
const baseQty = (mode, qty, isi) => (mode === 'ecer' ? qty / isi : qty);
const modesOf = (it) => (it.berkemasan ? (it.bisaEcer ? ['ecer', 'kemasan'] : ['kemasan']) : ['ukuran']);

export function KasirScreen() {
  // Daftar belanja disimpan di HP, jadi tidak hilang bila aplikasi tertutup atau listrik padam.
  let cart = { lines: [] };
  try {
    cart = JSON.parse(JSON.stringify(state.meta.cart || { lines: [] }));
  } catch { /* abaikan */ }
  if (!Array.isArray(cart.lines)) cart = { lines: [] };

  const lineName = (l) => {
    const it = state.items.get(l.itemId);
    return it ? itemName(it) : l.label || l.nama;
  };
  const cartTotal = () => cart.lines.reduce((a, l) => a + l.subtotal, 0);
  const saveCart = () => setMeta('cart', cart).catch((e) => console.error(e));

  // ---------- Cari barang ----------
  const results = h('div', { class: 'card card--flush list results', hidden: true });
  const cari = searchBox({
    placeholder: 'contoh: npk 1',
    label: 'Cari barang',
    onInput: renderResults,
    onEnter: (q) => {
      const first = cariBarang(q)[0];
      if (first) pick(first);
    },
    onCamera: bukaKamera,
  });
  cari.input.id = nid('cari');

  function renderResults(q = cari.value) {
    const ada = !!q.trim();
    results.hidden = !ada;
    if (!ada) {
      results.replaceChildren();
      return;
    }
    const list = cariBarang(q).slice(0, 30);
    results.replaceChildren(...(list.length
      ? list.map((it) => barisBarang(it, { onClick: pick }))
      : [empty('Barang tidak ditemukan. Coba kata lain, atau tekan tombol kamera.')]));
  }

  async function bukaKamera() {
    try {
      const { bukaScanner } = await import('../scan/kamera.js');
      bukaScanner({ onPilih: (it, info) => pick(it, info) });
    } catch (e) {
      console.error(e);
      toast(`Kamera tidak bisa dibuka: ${e.message || e}`, 'err', 5000);
    }
  }

  // ---------- Kartu barang terpilih ----------
  let picked = null;
  let mode = 'ecer';
  let qty = null;
  let priceOpen = false;
  let priceF = null;
  const card = h('section', { class: 'card card--active stack', hidden: true, 'aria-label': 'Barang terpilih' });
  let stokEl = null;
  let amountEl = null;
  let perEl = null;
  let subEl = null;
  let priceLink = null;
  let priceBox = null;

  let scanInfo = null; // hasil scan yang dipilih otomatis: { calon, koreksi }

  function pick(it, info = null) {
    picked = it;
    scanInfo = info?.otomatis ? info : null;
    mode = modesOf(it)[0]; // eceran didahulukan (kebiasaan toko)
    priceOpen = false;
    cari.clear();
    renderResults('');
    cari.input.blur();
    renderCard();
    card.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  function unpick() {
    picked = null;
    scanInfo = null;
    renderCard();
  }

  const normalPrice = () => (picked ? priceOf(picked, mode) : 0);
  const curPrice = () => (priceOpen && priceF?.raw ? priceF.value : normalPrice());

  function renderCard() {
    if (!picked) {
      card.hidden = true;
      card.replaceChildren();
      return;
    }
    const it = picked;
    const modes = modesOf(it);
    if (!modes.includes(mode)) mode = modes[0];
    card.hidden = false;
    stokEl = h('p', { class: 'picked__stok' });
    const seg = modes.length > 1
      ? segmented({
        options: [
          { value: 'ecer', label: `Eceran (${unitOf(it, 'ecer')})` },
          { value: 'kemasan', label: kapital(unitOf(it, 'kemasan')) },
        ],
        value: mode,
        label: 'Beli dalam',
        onChange: (v) => {
          mode = v;
          priceOpen = false;
          qty.setUnit(unitOf(it, mode));
          renderPrice();
        },
      })
      : null;
    qty = stepper({ value: 1, unit: unitOf(it, mode), label: 'Jumlah', onChange: renderPrice });
    qty.input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        add();
      }
    });
    amountEl = h('span', { class: 'picked__amount' });
    perEl = h('span', { class: 'picked__per' });
    subEl = h('span', { class: 'picked__per' });
    priceLink = h('button', { type: 'button', class: 'btn-link', onclick: togglePrice });
    priceBox = h('div');
    card.replaceChildren(...[
      h('div', { class: 'picked__head' },
        h('div', { class: 'grow' }, h('h2', { class: 'picked__name' }, itemName(it)), stokEl),
        h('button', { type: 'button', class: 'btn-icon btn-icon--plain', 'aria-label': 'Batal pilih barang', onclick: unpick }, icon('x', 22, 2.2))),
      scanInfo ? catatanScan(scanInfo) : null,
      seg?.el,
      h('div', { class: 'picked__qty' },
        qty.el,
        h('div', { class: 'picked__price' }, h('span', null, amountEl, perEl), subEl, priceLink)),
      priceBox,
      h('button', { type: 'button', class: 'btn btn-primary btn--block', onclick: add }, 'Tambah ke belanja'),
    ].filter(Boolean));
    renderStok();
    renderPrice();
  }

  // Barang dipilih otomatis dari foto: tunjukkan calon lain agar salah kenal bisa diperbaiki sekali ketuk.
  function catatanScan(info) {
    const alts = (info.calon || []).filter((x) => !x.dihapus).slice(0, 2);
    const ganti = (benar) => {
      info.koreksi?.(benar); // foto tadi disimpan sebagai contoh barang yang benar
      pick(benar);
    };
    return h('div', { class: 'note note--ok' }, icon('camera', 20),
      h('span', null, 'Dikenali dari foto. ',
        alts.length
          ? ['Bukan ini? ', ...alts.flatMap((a, i) => [i ? ' · ' : '', h('button', { type: 'button', class: 'btn-link', onclick: () => ganti(a) }, itemName(a))])]
          : 'Periksa namanya; bila salah, tekan × lalu cari manual.'));
  }

  function renderStok() {
    if (!stokEl || !picked) return;
    const s = getStok(picked);
    stokEl.textContent = `Stok: ${stokText(picked, s)}`;
    stokEl.classList.toggle('t-bon', s <= 2);
  }

  function renderPrice() {
    if (!picked) return;
    const unit = unitOf(picked, mode);
    const normal = normalPrice();
    if (priceOpen && !priceF) {
      priceF = field({
        label: `Harga khusus per ${unit}`,
        mode: 'money',
        value: normal,
        className: 'field--bon',
        hint: `Harga normal ${rp(normal)} tetap tercatat di Sheets.`,
      });
      priceF.input.addEventListener('input', renderPrice);
      priceF.input.addEventListener('focus', () => setTimeout(() => priceF.input.select(), 0));
      priceBox.replaceChildren(priceF.el);
    } else if (!priceOpen && priceF) {
      priceF = null;
      priceBox.replaceChildren();
    }
    const p = curPrice();
    amountEl.textContent = rp(p > 0 ? p : normal);
    perEl.textContent = `/${unit}`;
    const q = qty.value;
    subEl.textContent = q > 0 && q !== 1 && p > 0 ? `${fmtNum(q)} ${unit} = ${rp(Math.round(q * p))}` : '';
    subEl.hidden = !subEl.textContent;
    priceLink.textContent = priceOpen ? 'Pakai harga normal' : 'Ubah harga';
    priceBox.hidden = !priceOpen;
  }

  function togglePrice() {
    priceOpen = !priceOpen;
    renderPrice();
    if (priceOpen) priceF?.focus();
  }

  async function add() {
    if (!picked) return;
    const it = picked;
    const q = qty.value;
    if (!(q > 0)) {
      toast('Isi jumlah yang dibeli dulu', 'err');
      qty.focus();
      return;
    }
    const price = curPrice();
    if (!(price > 0)) {
      if (!priceOpen) togglePrice();
      priceF.setError('Isi harga lebih dari Rp0');
      priceF.focus();
      return;
    }
    const m = mode;
    const unit = unitOf(it, m);
    const isi = m === 'ecer' ? Number(it.isiEcer) || 1 : 1;
    const inCart = cart.lines.filter((l) => l.itemId === it.id).reduce((a, l) => a + baseQty(l.mode, l.qty, l.isi), 0);
    const sisa = round(getStok(it) - inCart, 6);
    if (sisa + 1e-9 < baseQty(m, q, isi)) {
      const ok = await confirmSheet(
        h('p', { class: 'sheet__msg' }, 'Sisa stok ', h('b', null, stokText(it, sisa)), '. Tetap tambahkan ke daftar belanja?'),
        { title: 'Stok tidak cukup', okText: 'Tetap tambah' },
      );
      if (!ok) return;
    }
    const key = `${it.id}|${m}`;
    const same = cart.lines.find((l) => l.key === key && l.price === price);
    if (same) {
      same.qty = round(same.qty + q, 6);
      same.subtotal = Math.round(same.qty * same.price);
    } else {
      cart.lines.push({
        key, itemId: it.id, tipe: it.tipe, nama: it.nama, variant: variantLabel(it), label: itemName(it),
        berkemasan: it.berkemasan, kemasan: it.kemasan, ukuran: it.ukuran,
        mode: m, unit, price, priceNormal: priceOf(it, m), isi, qty: q, subtotal: Math.round(q * price),
      });
    }
    saveCart();
    renderCart();
    toast(`${itemName(it)} masuk daftar belanja`, 'ok', 1500);
    unpick();
    if (window.matchMedia('(pointer: fine)').matches) cari.focus();
  }

  // ---------- Daftar belanja ----------
  const cartTitle = h('h2', { class: 'section-head__title' });
  const clearBtn = h('button', { type: 'button', class: 'btn-link btn-link--danger', onclick: clearCart }, 'Kosongkan');
  const cartList = h('div', { class: 'card card--flush list' });

  function renderCart() {
    const n = cart.lines.length;
    cartTitle.textContent = `Daftar belanja (${n})`;
    clearBtn.hidden = !n;
    cartList.replaceChildren(...(n
      ? cart.lines.map((l, i) => {
        const nama = lineName(l);
        const khusus = l.priceNormal != null && l.price !== l.priceNormal;
        const edit = () => editLine(i);
        return h('div', { class: 'list-row' },
          h('div', {
            class: 'list-row__main', role: 'button', tabindex: '0', 'aria-label': `Ubah ${nama}`,
            onclick: edit, onkeydown: (e) => { if (e.key === 'Enter') edit(); },
          },
          h('span', { class: 'list-row__name' }, nama),
          h('span', { class: 'list-row__detail' }, `${fmtNum(l.qty)} ${l.unit} × ${rp(l.price)}`,
            khusus ? h('span', { class: 't-bon t-bold' }, ' · harga khusus') : null)),
          h('span', { class: 'list-row__value' }, rp(l.subtotal)),
          h('button', { type: 'button', class: 'btn-icon btn-icon--plain', 'aria-label': `Hapus ${nama}`, onclick: () => removeLine(i) }, icon('x', 22, 2.2)));
      })
      : [empty('Belum ada barang. Cari barang lalu tekan "Tambah ke belanja".')]));
    renderBar();
  }

  function removeLine(i) {
    cart.lines.splice(i, 1);
    saveCart();
    renderCart();
  }

  async function clearCart() {
    const ok = await confirmSheet('Semua barang di daftar belanja akan dihapus.', { title: 'Kosongkan daftar belanja?', okText: 'Kosongkan', okClass: 'btn-danger' });
    if (!ok) return;
    cart = { lines: [] };
    saveCart();
    renderCart();
  }

  function editLine(i) {
    const l = cart.lines[i];
    if (!l) return;
    const st = stepper({ value: l.qty, unit: l.unit, wide: true, label: `Jumlah (${l.unit})` });
    const normal = l.priceNormal ?? l.price;
    const pf = field({ label: `Harga per ${l.unit}`, mode: 'money', value: l.price, hint: `Harga normal ${rp(normal)}` });
    sheet({
      title: lineName(l),
      body: h('div', { class: 'stack' }, h('div', { class: 'field' }, h('span', { class: 'field__label' }, 'Jumlah'), st.el), pf.el),
      actions: [
        { label: 'Hapus', class: 'btn-danger', onClick: () => removeLine(i) },
        {
          label: 'Simpan',
          class: 'btn-primary',
          onClick: () => {
            const q = st.value;
            const p = pf.value;
            if (!(q > 0)) {
              toast('Isi jumlah lebih dari 0', 'err');
              return false;
            }
            if (!(p > 0)) {
              pf.setError('Isi harga lebih dari Rp0');
              return false;
            }
            l.qty = q;
            l.price = p;
            l.subtotal = Math.round(q * p);
            saveCart();
            renderCart();
            return true;
          },
        },
      ],
    });
  }

  // ---------- Bilah bawah: cara bayar, total, Selesai ----------
  let payMode = 'pas';
  let cash = '';
  let busy = false;
  const pay = choiceGrid({
    options: [
      { value: 'pas', label: 'Uang pas' },
      { value: 'lebih', label: 'Uang lebih' },
      { value: 'bon', label: 'Bon', tone: 'bon' },
    ],
    value: 'pas',
    label: 'Cara bayar',
    onChange: (v) => {
      payMode = v;
      renderMode();
    },
  });

  // Uang lebih: keypad di dalam aplikasi (keyboard HP tidak muncul).
  const cashVal = h('span', { class: 'cash__value' });
  const cashRow = h('div', { class: 'cash' },
    h('div', { class: 'cash__box', role: 'status', 'aria-live': 'polite' }, h('span', { class: 'cash__label' }, 'Uang diterima'), cashVal),
    h('button', { type: 'button', class: 'cash__del', 'aria-label': 'Hapus satu angka', onclick: () => tekan('⌫') }, icon('backspace', 26)));
  const kembaliSlot = h('div');
  const pad = keypad({ keys: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '00', '000'], onKey: tekan });
  const lebihArea = h('div', { class: 'stack stack--sm' }, cashRow, kembaliSlot, pad);
  function tekan(k) {
    if (k === '⌫') cash = cash.slice(0, -1);
    else cash = (cash + k).replace(/^0+/, '').slice(0, 12);
    renderBar();
  }

  // Bon: nama pelanggan (dengan saran nama lama) + dibayar sekarang.
  const listId = nid('pelanggan');
  const namaF = field({ label: 'Nama pelanggan', placeholder: 'Ketik nama', list: listId, autocomplete: 'off' });
  const dibayarF = field({ label: 'Dibayar sekarang', mode: 'money', placeholder: 'Rp0' });
  const saran = h('datalist', { id: listId });
  dibayarF.input.addEventListener('input', () => renderBar());
  const bonArea = h('div', { class: 'grid-2' }, namaF.el, dibayarF.el, saran);

  const modeArea = h('div');
  const countEl = h('span', { class: 'pay__total-count' });
  const totalEl = h('span', { class: 'pay__total-amount' });
  const doneBtn = h('button', { type: 'button', class: 'btn btn-primary btn--lg btn--block', onclick: finish });
  const bar = h('div', { class: 'bottombar' },
    pay.el,
    modeArea,
    h('div', { class: 'pay__total' }, h('span', null, h('span', { class: 'pay__total-label' }, 'Total'), ' ', countEl), totalEl),
    doneBtn);

  function renderMode() {
    if (payMode === 'lebih') modeArea.replaceChildren(lebihArea);
    else if (payMode === 'bon') {
      saran.replaceChildren(...pelangganLama().map((p) => h('option', { value: p.nama })));
      modeArea.replaceChildren(bonArea);
    } else modeArea.replaceChildren();
    modeArea.hidden = payMode === 'pas';
    renderBar();
  }

  function renderBar() {
    const total = cartTotal();
    const n = cart.lines.length;
    countEl.textContent = `· ${n} barang`;
    totalEl.textContent = rp(total);
    let label = 'Selesai · uang pas';
    let cls = 'btn-primary';
    let ok = n > 0;
    if (payMode === 'lebih') {
      const c = Number(cash || 0);
      cashVal.textContent = rp(c);
      if (c < total || !n) {
        kembaliSlot.replaceChildren(summary({ label: 'Uang kurang', value: rp(total - c), bon: true }));
        label = 'Uang masih kurang';
        ok = false;
      } else {
        kembaliSlot.replaceChildren(summary({ label: 'Kembalian', value: rp(c - total) }));
        label = c === total ? 'Selesai · uang pas' : `Selesai · kembali ${rp(c - total)}`;
      }
    } else if (payMode === 'bon') {
      label = 'Simpan sebagai bon';
      cls = 'btn-bon';
    }
    doneBtn.className = `btn ${cls} btn--lg btn--block`;
    doneBtn.textContent = label;
    doneBtn.disabled = !ok || busy;
  }

  async function finish() {
    if (!cart.lines.length || busy) return;
    const total = cartTotal();
    let bayar = null;
    let bon = null;
    if (payMode === 'lebih') {
      bayar = Number(cash || 0);
      if (bayar < total) return;
    } else if (payMode === 'bon') {
      const nama = namaF.raw.replace(/\s+/g, ' ');
      const dib = dibayarF.raw ? dibayarF.value : 0;
      let bad = false;
      if (!nama) {
        namaF.setError('Isi nama pelanggan');
        bad = true;
      }
      if (!(dib >= 0)) {
        dibayarF.setError('Isi angka yang benar');
        bad = true;
      } else if (dib >= total) {
        dibayarF.setError('Uang sudah cukup. Pilih "Uang pas" atau "Uang lebih".');
        bad = true;
      }
      if (bad) {
        (nama ? dibayarF : namaF).focus();
        return;
      }
      const lama = pelangganLama().find((p) => norm(p.nama) === norm(nama));
      bayar = dib;
      bon = { nama: lama ? lama.nama : nama, telp: lama?.telp || '' };
    }
    busy = true;
    renderBar();
    try {
      const trx = await saveTransaksi(cart.lines, bayar, bon);
      cart = { lines: [] };
      await setMeta('cart', cart);
      scheduleSync(800);
      location.hash = `#/selesai/${encodeURIComponent(trx.id)}`;
    } catch (e) {
      console.error(e);
      toast(`Transaksi belum tersimpan: ${e.message || e}. Coba tekan lagi.`, 'err', 6000);
    } finally {
      busy = false;
      renderBar();
    }
  }

  // Keyboard komputer: angka langsung masuk ke "Uang diterima".
  function onKeydown(e) {
    if (payMode !== 'lebih' || document.querySelector('.sheet-back, .scanner')) return;
    if (e.target.closest?.('input, textarea, select')) return;
    if (/^\d$/.test(e.key)) tekan(e.key);
    else if (e.key === 'Backspace') tekan('⌫');
    else if (e.key === 'Enter' && !doneBtn.disabled) finish();
    else return;
    e.preventDefault();
  }
  document.addEventListener('keydown', onKeydown);

  // ---------- Susunan layar ----------
  const el = h('div', { class: 'kasir' },
    h('div', { class: 'kasir__col' },
      h('div', { class: 'field' }, h('label', { class: 'field__label', for: cari.input.id }, 'Cari barang'), cari.el),
      results,
      card),
    h('div', { class: 'kasir__col' },
      h('section', { class: 'stack stack--sm', 'aria-label': 'Daftar belanja' },
        h('div', { class: 'section-head' }, cartTitle, clearBtn),
        cartList),
      bar));

  renderCart();
  renderMode();
  const untrack = trackBar(bar);
  const off = onChange(() => {
    if (picked) {
      const fresh = state.items.get(picked.id);
      if (!fresh || fresh.dihapus) unpick();
      else {
        picked = fresh;
        renderStok();
      }
    }
    if (!results.hidden) renderResults();
  });

  return {
    title: 'Kasir',
    chips: ['printer', 'sync'],
    el,
    pick,
    destroy() {
      off();
      untrack();
      document.removeEventListener('keydown', onKeydown);
    },
  };
}
