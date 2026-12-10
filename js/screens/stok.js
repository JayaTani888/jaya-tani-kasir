// Update stok (DESIGN.md bagian 6, mockup UpdateStok.dc.html).
// Barang masuk: ditambah ke stok. Koreksi: jumlah sebenarnya di rak, perlu PIN admin, ada alasan.
// Keduanya disimpan sebagai mutasi (tambah/kurang), bukan menimpa angka.

import { h, icon, searchBox, segmented, stepper, field, chipChoice, summary, empty, toast, trackBar } from '../ui.js';
import { state, getStok, changeStock, onChange, itemName } from '../store.js';
import { fmtNum, stokText, stockUnit, round, satuan } from '../format.js';
import { askPin } from '../admin.js';
import { scheduleSync } from '../sync.js';
import { cariBarang, barisBarang } from '../cari.js';

export function UpdateStokScreen() {
  let item = null;
  let mode = 'masuk';
  let alasan = 'Salah hitung';
  let qty = null;
  let fKem = null;
  let fEcer = null;
  let stokEl = null;
  let jadiSlot = null;

  const results = h('div', { class: 'card card--flush list results', hidden: true });
  const cari = searchBox({
    placeholder: 'Cari barang',
    label: 'Cari barang',
    onInput: renderResults,
    onEnter: (q) => {
      const first = cariBarang(q)[0];
      if (first) pick(first);
    },
  });
  function renderResults(q = cari.value) {
    const ada = !!q.trim();
    results.hidden = !ada;
    if (!ada) {
      results.replaceChildren();
      return;
    }
    const list = cariBarang(q).slice(0, 30);
    results.replaceChildren(...(list.length ? list.map((it) => barisBarang(it, { onClick: pick })) : [empty('Barang tidak ditemukan. Coba kata lain.')]));
  }

  const card = h('section', { class: 'card card--active stack', 'aria-label': 'Barang terpilih' });
  const kosong = h('div', { class: 'card' }, empty('Cari barang yang stoknya mau ditambah atau dikoreksi.'));
  const saveBtn = h('button', { type: 'button', class: 'btn btn-primary btn--lg btn--block', onclick: simpan });
  const bar = h('div', { class: 'bottombar bottombar--center', hidden: true }, saveBtn);

  const ecerOk = (it) => it.berkemasan && it.bisaEcer && Number(it.isiEcer) > 0;
  const unitKem = (it) => satuan(stockUnit(it));

  function pick(it) {
    item = it;
    mode = 'masuk';
    results.hidden = true;
    cari.input.blur();
    render();
  }

  function render() {
    kosong.hidden = !!item;
    card.hidden = !item;
    bar.hidden = !item;
    if (!item) return;
    const it = item;
    stokEl = h('p', { class: 'picked__stok' });
    const seg = segmented({
      options: [{ value: 'masuk', label: 'Barang masuk' }, { value: 'koreksi', label: 'Koreksi' }],
      value: mode,
      label: 'Jenis perubahan',
      onChange: (v) => {
        mode = v;
        render();
      },
    });
    jadiSlot = h('div');
    const isi = [];
    if (mode === 'masuk') {
      qty = stepper({ value: 1, unit: unitKem(it), wide: true, label: 'Jumlah yang datang', onChange: renderJadi });
      isi.push(h('div', { class: 'field' }, h('span', { class: 'field__label' }, 'Berapa yang datang?'), qty.el), jadiSlot);
    } else {
      fKem = field({ label: '', mode: 'decimal', placeholder: `0 ${unitKem(it)}`, inputmode: 'decimal' });
      fKem.input.setAttribute('aria-label', `Jumlah ${unitKem(it)} sebenarnya`);
      fKem.input.addEventListener('input', renderJadi);
      const kotak = [fKem.el];
      if (ecerOk(it)) {
        fEcer = field({ label: '', mode: 'decimal', placeholder: `0 ${satuan(it.bentukEcer)}` });
        fEcer.input.setAttribute('aria-label', `Sisa ${satuan(it.bentukEcer)} eceran`);
        fEcer.input.addEventListener('input', renderJadi);
        kotak.push(fEcer.el);
      } else fEcer = null;
      const alasanC = chipChoice({
        options: ['Salah hitung', 'Rusak', 'Hilang'].map((a) => ({ value: a, label: a })),
        value: alasan,
        label: 'Alasan',
        onChange: (v) => { alasan = v; },
      });
      isi.push(
        h('div', { class: 'field' },
          h('span', { class: 'field__label' }, 'Jumlah sebenarnya di rak'),
          h('div', { class: fEcer ? 'grid-2' : '' }, ...kotak),
          fEcer ? h('span', { class: 'field__hint' }, `Kiri: ${unitKem(it)} · kanan: ${satuan(it.bentukEcer)} eceran`) : null),
        jadiSlot,
        h('div', { class: 'field' }, h('span', { class: 'field__label' }, 'Alasan'), alasanC.el),
        h('p', { class: 'row t-sm t-muted' }, icon('lock', 18), 'Koreksi butuh PIN admin'));
    }
    card.replaceChildren(
      h('div', { class: 'picked__head' },
        h('div', { class: 'grow' }, h('h2', { class: 'picked__name' }, itemName(it)), stokEl),
        h('button', { type: 'button', class: 'btn-icon btn-icon--plain', 'aria-label': 'Batal pilih barang', onclick: () => { item = null; render(); } }, icon('x', 22, 2.2))),
      seg.el,
      ...isi);
    renderStok();
    renderJadi();
  }

  function renderStok() {
    if (!item || !stokEl) return;
    stokEl.replaceChildren('Stok sekarang: ', h('b', null, stokText(item, getStok(item))));
  }

  /** Hasil hitung: { delta, target } atau { err: [isian, pesan] }. */
  function hitung() {
    const cur = getStok(item);
    if (mode === 'masuk') {
      const q = qty.value;
      if (!(q > 0)) return { err: [qty, 'Isi jumlah yang datang'] };
      return { delta: q, target: round(cur + q, 6), teks: `${fmtNum(q)} ${unitKem(item)}` };
    }
    const has1 = !!fKem.raw;
    const has2 = !!fEcer?.raw;
    const a = has1 ? fKem.value : 0;
    const b = has2 ? fEcer.value : 0;
    if (has1 && !(a >= 0)) return { err: [fKem, 'Isi angka yang benar'] };
    if (has2 && !(b >= 0)) return { err: [fEcer, 'Isi angka yang benar'] };
    if (!has1 && !has2) return { err: [fKem, 'Isi jumlah yang ada di rak'], kosong: true };
    const target = round(a + (fEcer ? b / Number(item.isiEcer) : 0), 6);
    return { delta: round(target - cur, 6), target };
  }

  function renderJadi() {
    if (!item || !jadiSlot) return;
    const r = hitung();
    jadiSlot.hidden = !!r.err;
    if (r.err) {
      jadiSlot.replaceChildren();
      saveBtn.textContent = mode === 'masuk' ? 'Simpan' : 'Simpan koreksi';
      return;
    }
    jadiSlot.replaceChildren(summary({ label: 'Stok jadi', value: stokText(item, r.target) }));
    saveBtn.textContent = mode === 'masuk' ? `Simpan · tambah ${r.teks}` : 'Simpan koreksi';
  }

  async function simpan() {
    if (!item) return;
    const r = hitung();
    if (r.err) {
      r.err[0].setError?.(r.err[1]);
      if (!r.err[0].setError) toast(r.err[1], 'err');
      r.err[0].focus();
      return;
    }
    if (Math.abs(r.delta) < 1e-9) {
      toast('Stok tidak berubah', 'info');
      return;
    }
    const it = item;
    const before = stokText(it, getStok(it));
    const after = stokText(it, r.target);
    let oleh = null;
    if (mode === 'koreksi') {
      oleh = await askPin({ untuk: `koreksi stok ${itemName(it)}` });
      if (!oleh) return;
    }
    saveBtn.disabled = true;
    try {
      await changeStock(it, mode === 'masuk'
        ? { jenis: 'tambah', delta: r.delta, ket: `Barang masuk ${r.teks}` }
        : { jenis: 'koreksi', delta: r.delta, ket: `Koreksi ${before} → ${after} (${alasan})`, oleh, alasan });
    } catch (e) {
      toast(`Belum tersimpan: ${e.message || e}`, 'err', 5000);
      return;
    } finally {
      saveBtn.disabled = false;
    }
    toast(`Stok ${itemName(it)} sekarang ${after}`, 'ok', 3500);
    scheduleSync(800);
    item = state.items.get(it.id) || it;
    render();
  }

  const off = onChange(() => {
    if (item) {
      const fresh = state.items.get(item.id);
      if (!fresh || fresh.dihapus) {
        item = null;
        render();
        return;
      }
      item = fresh;
      renderStok();
      renderJadi();
    }
    if (!results.hidden) renderResults();
  });
  render();
  const untrack = trackBar(bar);

  return {
    title: 'Update stok',
    el: h('div', { class: 'stack narrow' }, cari.el, results, kosong, card, bar),
    destroy() {
      off();
      untrack();
    },
  };
}
