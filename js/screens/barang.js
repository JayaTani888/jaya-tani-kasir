// Barang baru dan Ubah data barang (DESIGN.md bagian 6, mockup BarangBaru.dc.html dan UbahBarang.dc.html).

import {
  h, icon, field, selectField, segmented, choiceGrid, searchBox, note, empty, confirmSheet, toast, trackBar,
} from '../ui.js';
import {
  state, activeItems, distinct, saveItem, deleteItem, findDuplicate, getStok, itemName, changeStock, onChange,
  fotosBarang, addFoto, hapusFoto, MAKS_FOTO_PER_BARANG, BATAS_STOK_MENIPIS,
} from '../store.js';
import { norm, parseNum, fmtNum, satuan, kapital, stokText } from '../format.js';
import { askPin } from '../admin.js';
import { scheduleSync } from '../sync.js';
import { cariBarang, barisBarang } from '../cari.js';
import { kembaliKe } from '../nav.js';

const DEF_KEMASAN = ['Karung', 'Jerigen', 'Dus', 'Botol', 'Bungkus', 'Slop'];
const LAIN = '__lain';

/** "1 Liter" → { n: 1, u: 'Liter' }; "50" → { n: 50, u: '' }; teks tanpa angka → null. */
function bacaUkuran(s) {
  const m = String(s ?? '').trim().match(/^(\d+(?:[.,]\d+)?)\s*(.*)$/);
  if (!m) return null;
  const n = parseNum(m[1]);
  return n > 0 ? { n, u: m[2].trim() } : null;
}

// ---------- Formulir ----------

function barangForm({ item = null, onSaved, onDeleted, onCancel }) {
  const legacy = item && !item.berkemasan;
  const d = item || {};

  const nama = field({ label: 'Nama barang', required: true, placeholder: 'contoh: Pupuk NPK 16-16-16', value: d.nama });
  const ukuran = field({
    label: 'Ukuran',
    placeholder: '1 Liter',
    value: item && item.berkemasan && item.beratVolume ? `${fmtNum(item.beratVolume)}${item.satuan ? ` ${item.satuan}` : ''}` : '',
  });

  // Jenis: dari jenis yang sudah ada + "Jenis lain…".
  const jenisList = distinct('tipe');
  const jenisOpts = [{ value: '', label: 'Pilih jenis' }, ...jenisList.map((t) => ({ value: t, label: t })), { value: LAIN, label: 'Jenis lain…' }];
  const jenis = selectField({ label: 'Jenis', required: true, options: jenisOpts, value: d.tipe && jenisList.includes(d.tipe) ? d.tipe : '', onChange: () => layout() });
  const jenisLain = field({ label: 'Tulis jenisnya', placeholder: 'contoh: Pupuk', hint: 'Jenis baru muncul sebagai pilihan untuk barang berikutnya.' });

  // Dijual per: pilihan bawaan + satuan yang pernah dipakai + "Satuan lain".
  const awalKemasan = item ? (item.berkemasan ? item.kemasan : item.ukuran) || '' : '';
  const kemasanOpts = [];
  const seen = new Set();
  const addOpt = (v) => {
    const s = String(v || '').trim();
    if (s && !seen.has(norm(s))) {
      seen.add(norm(s));
      kemasanOpts.push({ value: s, label: kapital(satuan(s)) });
    }
  };
  DEF_KEMASAN.forEach(addOpt);
  distinct('kemasan').forEach(addOpt);
  addOpt(awalKemasan);
  const cocokAwal = kemasanOpts.find((o) => norm(o.value) === norm(awalKemasan));
  let lainOn = false;
  const addBtn = h('button', { type: 'button', class: 'choice-grid__opt choice-grid__add', 'aria-pressed': 'false' }, '+ Satuan lain');
  const dijual = choiceGrid({
    options: kemasanOpts,
    value: cocokAwal ? cocokAwal.value : null,
    label: 'Dijual per',
    extra: addBtn,
    onChange: () => {
      lainOn = false;
      dijualErr.hidden = true;
      layout();
    },
  });
  const satuanLain = field({ label: 'Tulis satuannya', placeholder: 'contoh: lembar', hint: 'Satuan baru disimpan dan muncul sebagai pilihan untuk barang berikutnya.' });
  satuanLain.input.addEventListener('input', () => layout());
  addBtn.addEventListener('click', () => {
    lainOn = true;
    dijual.value = null;
    dijualErr.hidden = true;
    layout();
    satuanLain.focus();
  });
  const dijualErr = h('span', { class: 'field__error', role: 'alert', hidden: true }, 'Pilih satuan jualnya');

  const harga = field({ label: 'Harga per kemasan', required: true, mode: 'money', placeholder: 'Rp0', value: d.berkemasan ? d.hargaKemasan : d.harga });
  const stokAwal = field({ label: 'Stok awal', mode: 'decimal', placeholder: '0' });

  const ecer = segmented({
    options: [{ value: true, label: 'Ya' }, { value: false, label: 'Tidak' }],
    value: !!d.bisaEcer,
    label: 'Bisa dibeli eceran?',
    onChange: () => {
      // Bantu isi: isi 1 kemasan = ukuran (mis. 50 kg).
      if (ecer.value && !isi.raw) {
        const u = bacaUkuran(ukuran.raw);
        if (u && u.u) isi.value = `${fmtNum(u.n)} ${u.u}`;
      }
      layout();
    },
  });
  const isi = field({ label: 'Isi 1 kemasan', placeholder: '50 kg', value: d.bisaEcer && d.isiEcer ? `${fmtNum(d.isiEcer)} ${d.bentukEcer || ''}`.trim() : '' });
  const hargaEcer = field({ label: 'Harga per eceran', mode: 'money', placeholder: 'Rp0', value: d.hargaEcer });
  isi.input.addEventListener('input', () => layout());
  const ecerCard = h('div', { class: 'card stack' }, h('h3', { class: 'card__title' }, 'Aturan eceran'), h('div', { class: 'grid-2' }, isi.el, hargaEcer.el));

  const kemasanNow = () => (lainOn ? satuanLain.raw : dijual.value || '');
  const ecerUnit = () => {
    const r = bacaUkuran(isi.raw);
    if (r && r.u) return r.u;
    const u = bacaUkuran(ukuran.raw);
    return u?.u || '';
  };

  // ---- Foto untuk scan kamera ----
  const pending = []; // foto untuk barang baru, disimpan setelah barang tersimpan
  const fotoGrid = h('div', { class: 'photo-grid' });
  function renderFoto() {
    const ada = item ? fotosBarang(item.id) : pending;
    const tiles = ada.map((f, i) => h('div', { class: 'photo' },
      h('img', { src: f.thumb, alt: `Foto ${i + 1}` }),
      h('button', {
        type: 'button',
        class: 'photo__del',
        'aria-label': `Hapus foto ${i + 1}`,
        onclick: async () => {
          if (item) {
            const ok = await confirmSheet('Foto ini tidak dipakai lagi untuk mengenali barang.', { title: 'Hapus foto?', okText: 'Hapus foto', okClass: 'btn-danger' });
            if (!ok) return;
            await hapusFoto(f.id);
            scheduleSync();
          } else pending.splice(i, 1);
          renderFoto();
        },
      }, icon('trash', 18))));
    if (ada.length < MAKS_FOTO_PER_BARANG) {
      tiles.push(h('button', { type: 'button', class: 'photo photo--add', onclick: tambahFoto }, icon('camera', 26), 'Tambah foto'));
    }
    fotoGrid.replaceChildren(...tiles);
  }
  async function tambahFoto() {
    let mod;
    try {
      mod = await import('../scan/kamera.js');
    } catch (e) {
      toast(`Kamera tidak bisa dibuka: ${e.message || e}`, 'err', 5000);
      return;
    }
    const label = nama.raw || (item ? itemName(item) : 'barang ini');
    const ada = item ? fotosBarang(item.id).length : pending.length;
    const hasil = await mod.ambilFotoContoh({ nama: label, sisa: Math.max(1, MAKS_FOTO_PER_BARANG - ada) });
    if (!hasil.length) return;
    if (item) {
      for (const f of hasil) await addFoto(item.id, f);
      scheduleSync();
    } else pending.push(...hasil);
    renderFoto();
    toast(`${hasil.length} foto tersimpan untuk scan`, 'ok', 1800);
  }

  // ---- Susunan ----
  const jenisSlot = h('div');
  const satuanSlot = h('div');
  const el = h('div', { class: 'stack narrow' },
    nama.el,
    h('div', { class: 'grid-2' }, ukuran.el, jenis.el),
    jenisSlot,
    h('div', { class: 'field' }, h('span', { class: 'field__label' }, 'Dijual per', h('span', { class: 'field__req' }, ' *')), dijual.el, dijualErr),
    satuanSlot,
    h('div', { class: 'grid-2' }, harga.el, item ? h('div', { class: 'field' },
      h('span', { class: 'field__label' }, 'Stok sekarang'),
      h('b', { class: 't-md' }, stokText(item, getStok(item))),
      h('span', { class: 'field__hint' }, 'Ubah lewat menu Update stok')) : stokAwal.el),
    h('div', { class: 'field' }, h('span', { class: 'field__label' }, 'Bisa dibeli eceran?'), ecer.el),
    ecerCard,
    h('section', { class: 'card stack' },
      h('h3', { class: 'card__title' }, 'Foto untuk scan kamera'),
      h('p', { class: 'field__hint' }, `Foto kemasan dari depan, 2–${MAKS_FOTO_PER_BARANG} foto dari arah berbeda. Dipakai tombol kamera di Kasir. Boleh dilewati.`),
      fotoGrid),
    item ? h('div', null, h('button', { type: 'button', class: 'btn-link btn-link--danger', onclick: hapus }, icon('trash', 18), 'Hapus barang ini')) : null);

  function layout() {
    jenisSlot.replaceChildren(...(jenis.value === LAIN ? [jenisLain.el] : []));
    jenisSlot.hidden = jenis.value !== LAIN;
    addBtn.classList.toggle('is-on', lainOn);
    addBtn.setAttribute('aria-pressed', lainOn ? 'true' : 'false');
    satuanSlot.replaceChildren(...(lainOn ? [satuanLain.el] : []));
    satuanSlot.hidden = !lainOn;
    const k = satuan(kemasanNow()) || 'kemasan';
    harga.setLabel(`Harga per ${k}`);
    stokAwal.input.placeholder = `0 ${k}`;
    isi.setLabel(`Isi 1 ${k}`);
    hargaEcer.setLabel(`Harga per ${satuan(ecerUnit()) || 'eceran'}`);
    ecerCard.hidden = !ecer.value;
  }

  function kumpulkan() {
    const errs = [];
    const salah = (f, msg) => {
      f.setError(msg);
      errs.push(f);
    };
    [nama, ukuran, harga, stokAwal, isi, hargaEcer, satuanLain, jenisLain].forEach((f) => f.setError(null));
    jenis.setError(null);
    dijualErr.hidden = true;

    const out = { nama: nama.raw.replace(/\s+/g, ' ') };
    if (!out.nama) salah(nama, 'Isi nama barang');
    out.tipe = jenis.value === LAIN ? jenisLain.raw.replace(/\s+/g, ' ') : jenis.value;
    if (!out.tipe) {
      if (jenis.value === LAIN) salah(jenisLain, 'Tulis jenisnya');
      else {
        jenis.setError('Pilih jenis barang');
        errs.push(jenis);
      }
    }
    const kemasan = kemasanNow().trim();
    if (!kemasan) {
      if (lainOn) salah(satuanLain, 'Tulis satuannya, mis. lembar');
      else {
        dijualErr.hidden = false;
        errs.push({ focus: () => dijual.el.querySelector('button')?.focus() });
      }
    }
    let ukur = null;
    if (ukuran.raw) {
      ukur = bacaUkuran(ukuran.raw);
      if (!ukur) salah(ukuran, 'Tulis angka lalu satuannya, mis. 1 Liter atau 50 kg');
    }
    const hrg = harga.value;
    if (!(hrg > 0)) salah(harga, harga.raw ? 'Harga harus lebih dari Rp0' : 'Isi harganya');
    let stok0 = 0;
    if (!item && stokAwal.raw) {
      stok0 = stokAwal.value;
      if (!(stok0 >= 0)) salah(stokAwal, 'Isi angka yang benar');
    }
    let isiN = null;
    let bentuk = null;
    let hrgEcer = null;
    if (ecer.value) {
      const r = bacaUkuran(isi.raw);
      bentuk = ecerUnit();
      if (!r) salah(isi, isi.raw ? 'Tulis angka lalu satuannya, mis. 50 kg' : 'Isi berapa banyak dalam 1 kemasan, mis. 50 kg');
      else if (!bentuk) salah(isi, 'Tulis satuannya juga, mis. 50 kg');
      else isiN = r.n;
      hrgEcer = hargaEcer.value;
      if (!(hrgEcer > 0)) salah(hargaEcer, hargaEcer.raw ? 'Harga harus lebih dari Rp0' : 'Isi harga eceran');
    }
    // Barang lama "tanpa kemasan" (mis. dijual per kg) tetap disimpan dengan bentuk lamanya
    // selama tidak diberi ukuran atau aturan eceran.
    if (legacy && !ukur && !ecer.value) {
      Object.assign(out, {
        berkemasan: false, kemasan: null, beratVolume: null, satuan: null, hargaKemasan: null,
        bisaEcer: false, hargaEcer: null, isiEcer: null, bentukEcer: null, harga: hrg, ukuran: kemasan,
      });
    } else {
      Object.assign(out, {
        berkemasan: true, kemasan, beratVolume: ukur ? ukur.n : null, satuan: ukur ? ukur.u || null : null, hargaKemasan: hrg,
        bisaEcer: !!ecer.value, hargaEcer: ecer.value ? hrgEcer : null, isiEcer: ecer.value ? isiN : null,
        bentukEcer: ecer.value ? bentuk : null, harga: null, ukuran: null,
      });
    }
    return { out, errs, stok0 };
  }

  let busy = false;
  async function simpan(btn) {
    if (busy) return;
    const { out, errs, stok0 } = kumpulkan();
    if (errs.length) {
      errs[0].focus?.();
      toast('Lengkapi isian yang ditandai', 'err');
      return;
    }
    const dup = findDuplicate(out, item?.id);
    if (dup) {
      nama.setError(`Sudah ada barang yang sama: ${itemName(dup)}`);
      nama.focus();
      return;
    }
    busy = true;
    btn.disabled = true;
    try {
      const saved = await saveItem(item ? { ...out, id: item.id } : out);
      if (!item && stok0 > 0) {
        await changeStock(saved, { jenis: 'awal', delta: stok0, ket: `Stok awal ${fmtNum(stok0)} ${satuan(saved.kemasan || saved.ukuran)}` });
      }
      for (const f of pending.splice(0)) await addFoto(saved.id, f);
      scheduleSync();
      toast(`"${itemName(saved)}" tersimpan`, 'ok');
      onSaved?.(saved);
    } catch (e) {
      console.error(e);
      toast(`Belum tersimpan: ${e.message || e}`, 'err', 5000);
    } finally {
      busy = false;
      btn.disabled = false;
    }
  }

  async function hapus() {
    const role = await askPin({ untuk: `hapus barang ${itemName(item)}` });
    if (!role) return;
    const ok = await confirmSheet(
      'Barang tidak muncul lagi di Kasir dan Update stok. Riwayat transaksinya tetap tersimpan, dan di Sheets hanya ditandai "dihapus".',
      { title: `Hapus ${itemName(item)}?`, okText: 'Hapus barang', okClass: 'btn-danger' },
    );
    if (!ok) return;
    await deleteItem(item.id, role);
    scheduleSync();
    toast('Barang dihapus', 'ok');
    onDeleted?.();
  }

  const saveBtn = h('button', { type: 'button', class: 'btn btn-primary' }, 'Simpan barang');
  saveBtn.addEventListener('click', () => simpan(saveBtn));
  const bar = h('div', { class: 'bottombar bottombar--center' },
    h('div', { class: 'bottombar__row' },
      h('button', { type: 'button', class: 'btn btn-secondary', onclick: () => onCancel?.() }, 'Batal'),
      saveBtn));

  layout();
  renderFoto();
  const off = onChange(() => { if (item) renderFoto(); });
  return { el: h('div', null, el, bar), bar, destroy: off, focus: () => nama.focus() };
}

// ---------- Layar Barang baru ----------

export function BarangBaruScreen() {
  const wrap = h('div');
  let form = null;
  let untrack = () => {};
  function baru() {
    form?.destroy();
    untrack();
    form = barangForm({
      onSaved: () => {
        baru(); // formulir kosong lagi untuk barang berikutnya
        window.scrollTo(0, 0);
      },
      onCancel: () => { location.hash = '#/'; },
    });
    wrap.replaceChildren(form.el);
    untrack = trackBar(form.bar);
  }
  baru();
  return {
    title: 'Barang baru',
    el: wrap,
    destroy() {
      form?.destroy();
      untrack();
    },
  };
}

// ---------- Layar Ubah data barang (daftar) dan formulir ubah ----------

export function UbahBarangScreen(id) {
  if (id) return ubahSatu(id);
  const cari = searchBox({ placeholder: 'Cari nama barang', label: 'Cari barang', onInput: render });
  const info = h('p', { class: 't-sm t-muted' });
  const list = h('div', { class: 'card card--flush list' });
  function render() {
    const q = cari.value.trim();
    const rows = q ? cariBarang(q) : activeItems();
    info.textContent = q ? `${rows.length} barang cocok · ketuk untuk mengubah` : `${rows.length} barang · ketuk untuk mengubah`;
    list.replaceChildren(...(rows.length
      ? rows.map((it) => barisBarang(it, { href: `#/ubah-barang/${encodeURIComponent(it.id)}`, chevron: true }))
      : [empty(q ? 'Barang tidak ditemukan. Coba kata lain.' : 'Belum ada barang. Tambahkan lewat menu Barang baru.')]));
  }
  const off = onChange(render);
  render();
  return {
    title: 'Ubah data barang',
    el: h('div', { class: 'stack narrow' },
      cari.el, info, list,
      note(`Stok hampir habis (${BATAS_STOK_MENIPIS} atau kurang) ditandai oranye. Tambah stoknya lewat menu Update stok.`)),
    destroy: off,
  };
}

function ubahSatu(id) {
  const item = state.items.get(id);
  if (!item || item.dihapus) {
    return {
      title: 'Ubah data barang',
      back: '#/ubah-barang',
      el: h('div', { class: 'card narrow' }, empty('Barang tidak ditemukan. Mungkin sudah dihapus.'),
        h('a', { class: 'btn btn-secondary btn--block', href: '#/ubah-barang' }, 'Kembali ke daftar barang')),
    };
  }
  const kembali = () => kembaliKe('#/ubah-barang');
  const form = barangForm({ item, onSaved: kembali, onDeleted: kembali, onCancel: kembali });
  const untrack = trackBar(form.bar);
  return {
    title: 'Ubah data barang',
    back: '#/ubah-barang',
    el: form.el,
    destroy() {
      form.destroy();
      untrack();
    },
  };
}
