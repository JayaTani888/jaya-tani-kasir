// Catatan bon (DESIGN.md bagian 6, mockup CatatanBon.dc.html): bon dikelompokkan per pelanggan.
// Bayar membuka sheet; pembayaran dibagi ke bon paling lama lebih dulu.

import { h, icon, searchBox, field, choiceGrid, summary, empty, sheet, confirmSheet, toast } from '../ui.js';
import { pelangganList, bayarPelanggan, onChange, hapusBon, ubahBon, hapusBayarBon, peranLabel, bonList } from '../store.js';
import { askPin } from '../admin.js';
import { scheduleSync, onSync } from '../sync.js';
import { rp, norm, fmtDateShort, fmtDateTime } from '../format.js';

const NOMINAL = [500000, 200000, 100000, 50000, 20000, 10000, 5000];

export function BonScreen() {
  let lihatLunas = false;
  const sum = h('div');
  const listEl = h('div', { class: 'card card--flush list' });
  const cari = searchBox({ placeholder: 'Cari nama pelanggan', label: 'Cari nama pelanggan', onInput: render });
  const toggleBtn = h('button', { type: 'button', class: 'btn-link', onclick: () => { lihatLunas = !lihatLunas; render(); } });

  function render() {
    const belum = pelangganList();
    const total = belum.reduce((a, p) => a + p.sisa, 0);
    sum.replaceChildren(h('div', { class: 'summary summary--bon summary--stack' },
      h('span', { class: 'summary__label' }, 'Belum lunas'),
      h('span', { class: 'summary__value' }, rp(total)),
      h('span', { class: 'summary__sub' }, belum.length ? `dari ${belum.length} pelanggan` : 'Semua bon sudah lunas')));
    const q = norm(cari.value);
    const rows = (lihatLunas ? pelangganList({ lunas: true }) : belum)
      .filter((p) => !q || norm(`${p.nama} ${p.telp}`).includes(q));
    listEl.replaceChildren(...(rows.length
      ? rows.map((p) => baris(p))
      : [empty(q ? 'Nama tidak ditemukan.' : lihatLunas ? 'Belum ada bon lunas dalam 30 hari terakhir.' : 'Tidak ada bon yang belum lunas.')]));
    toggleBtn.textContent = lihatLunas ? 'Kembali ke bon belum lunas' : 'Lihat bon yang sudah lunas (30 hari)';
  }

  function baris(p) {
    const lunas = p.sisa <= 0;
    return h('div', { class: 'list-row' },
      h('div', {
        class: 'list-row__main', role: 'button', tabindex: '0', 'aria-label': `Rincian bon ${p.nama}`,
        onclick: () => rincian(p), onkeydown: (e) => { if (e.key === 'Enter') rincian(p); },
      },
      h('span', { class: 'list-row__name' }, p.nama),
      h('span', { class: 'list-row__detail list-row__detail--sm' }, `${p.jumlahBon} bon · terakhir ${fmtDateShort(p.terakhir)}`),
      lunas ? h('span', { class: 't-sm t-bold t-ok' }, 'Lunas') : h('span', { class: 'list-row__value list-row__value--bon' }, rp(p.sisa))),
      lunas ? null : h('button', { type: 'button', class: 'btn btn-primary btn--sm', onclick: () => bayar(p) }, 'Bayar'));
  }

  // ---- Bayar (sheet) ----
  function bayar(p) {
    const opsi = [{ value: 'lunas', label: 'Lunasi' }];
    NOMINAL.filter((n) => n <= p.sisa / 2).slice(0, 2).forEach((n) => opsi.push({ value: String(n), label: rp(n) }));
    const jumlah = field({ label: 'Jumlah dibayar', mode: 'money', value: p.sisa, inputClass: 'field__input--strong' });
    const pilih = choiceGrid({
      options: opsi,
      value: 'lunas',
      soft: true,
      cols: opsi.length === 2 ? 2 : 3,
      label: 'Jumlah cepat',
      onChange: (v) => {
        jumlah.value = v === 'lunas' ? p.sisa : Number(v);
        jumlah.setError(null);
        upd();
      },
    });
    const sisaSlot = h('div');
    function upd() {
      const v = jumlah.raw ? jumlah.value : 0;
      const s = p.sisa - (v > 0 ? v : 0);
      sisaSlot.replaceChildren(s < 0
        ? summary({ label: 'Lebih dari sisa bon', value: rp(-s), bon: true })
        : summary({ label: 'Sisa setelah bayar', value: s === 0 ? 'Rp0 · Lunas' : rp(s), bon: s > 0 }));
      const cocok = opsi.find((o) => (o.value === 'lunas' ? p.sisa : Number(o.value)) === v);
      pilih.value = cocok ? cocok.value : null;
    }
    jumlah.input.addEventListener('input', upd);
    const simpan = h('button', { type: 'button', class: 'btn btn-primary btn--lg btn--block' }, 'Simpan pembayaran');
    const s = sheet({
      title: `Bayar bon · ${p.nama}`,
      sub: ['Sisa bon ', h('b', { class: 't-bon' }, rp(p.sisa))],
      body: h('div', { class: 'stack' },
        pilih.el, jumlah.el, sisaSlot, simpan,
        h('div', { class: 'spread' },
          h('button', { type: 'button', class: 'btn-link', onclick: () => { s.close(); rincian(p); } }, 'Lihat rincian bon'),
          h('button', { type: 'button', class: 'btn-link btn-link--danger', onclick: () => { s.close(); kelola(p); } }, 'Ubah / hapus (PIN)'))),
    });
    simpan.addEventListener('click', async () => {
      const v = jumlah.value;
      if (!(v > 0)) {
        jumlah.setError('Isi jumlah yang dibayar');
        return;
      }
      if (v > p.sisa) {
        jumlah.setError(`Lebih besar dari sisa bon (${rp(p.sisa)})`);
        return;
      }
      simpan.disabled = true;
      try {
        await bayarPelanggan(p, v);
      } catch (e) {
        simpan.disabled = false;
        toast(`Pembayaran belum tersimpan: ${e.message || e}`, 'err', 5000);
        return;
      }
      s.close();
      const sisa = p.sisa - v;
      toast(sisa > 0 ? `Pembayaran ${rp(v)} dicatat · sisa ${rp(sisa)}` : `Bon ${p.nama} lunas`, 'ok', 3500);
      scheduleSync(800);
    });
    upd();
  }

  // ---- Rincian semua bon seorang pelanggan ----
  function rincian(p) {
    const bons = p.bons;
    const telp = String(p.telp || '').trim();
    sheet({
      title: `Rincian bon · ${p.nama}`,
      sub: p.sisa > 0 ? ['Sisa ', h('b', { class: 't-bon' }, rp(p.sisa)), ` dari ${bons.length} bon`] : 'Semua bon sudah lunas',
      body: h('div', { class: 'stack' },
        telp ? h('a', { class: 'btn btn-secondary btn--sm', href: `tel:${telp.replace(/[^\d+]/g, '')}` }, icon('phone', 18), telp) : null,
        ...bons.map((b) => h('div', { class: 'card stack stack--xs' },
          h('div', { class: 'spread spread--base' },
            h('b', null, fmtDateTime(b.waktu)),
            b.sisa > 0 ? h('b', { class: 't-bon' }, `Sisa ${rp(b.sisa)}`) : h('span', { class: 'badge badge--ok' }, 'Lunas')),
          h('p', { class: 't-sm t-muted' }, `No. ${b.noTrx} · Belanja ${rp(b.total)} · Dibayar saat belanja ${rp(b.bayarAwal ?? 0)}`),
          ...(b.bayar || []).map((x) => h('p', { class: 't-sm' }, `Bayar ${rp(x.jumlah)} · ${fmtDateTime(x.waktu)}${x.pending ? ' · belum terkirim' : ''}`)),
          b.pending ? h('p', { class: 't-sm t-bon' }, 'Ada perubahan yang belum terkirim ke Sheets.') : null))),
      actions: [{ label: 'Tutup', class: 'btn-secondary' }],
    });
  }

  // ---- Admin: ubah nama/telp, hapus pembayaran, hapus bon (perlu PIN) ----
  async function kelola(p0) {
    const role = await askPin({ untuk: `ubah / hapus bon ${p0.nama}` });
    if (!role) return;
    const ids = new Set(p0.bons.map((b) => b.id));
    const bonsNow = () => bonList().filter((b) => ids.has(b.id));
    const fNama = field({ label: 'Nama pelanggan', value: p0.nama });
    const fTelp = field({ label: 'No. HP / WA (boleh kosong)', type: 'tel', inputmode: 'tel', value: p0.telp });
    const listBox = h('div', { class: 'stack stack--sm' });

    function renderList() {
      const bons = bonsNow();
      listBox.replaceChildren(...(bons.length ? bons.map((b) => h('div', { class: 'card stack stack--xs' },
        h('div', { class: 'spread spread--base' }, h('b', null, fmtDateTime(b.waktu)), h('b', { class: b.sisa > 0 ? 't-bon' : 't-ok' }, b.sisa > 0 ? `Sisa ${rp(b.sisa)}` : 'Lunas')),
        h('p', { class: 't-sm t-muted' }, `No. ${b.noTrx} · Belanja ${rp(b.total)}`),
        ...(b.bayar || []).map((x) => h('div', { class: 'spread' },
          h('span', { class: 't-sm' }, `Bayar ${rp(x.jumlah)} · ${fmtDateTime(x.waktu)}`),
          h('button', {
            type: 'button',
            class: 'btn-link btn-link--danger',
            onclick: async () => {
              const ok = await confirmSheet(`Hapus pembayaran ${rp(x.jumlah)}? Sisa bon akan bertambah lagi.`, { title: 'Hapus pembayaran?', okText: 'Hapus', okClass: 'btn-danger' });
              if (!ok) return;
              await hapusBayarBon(b, x, role);
              scheduleSync(800);
              toast(`Pembayaran ${rp(x.jumlah)} dihapus`, 'ok');
              renderList();
            },
          }, 'Hapus'))),
        h('button', {
          type: 'button',
          class: 'btn-link btn-link--danger',
          onclick: async () => {
            const ok = await confirmSheet(
              'Penjualannya tetap tercatat; hanya catatan hutangnya yang dihapus. Bila penjualannya juga dobel, batalkan transaksinya di Riwayat transaksi.',
              { title: `Hapus bon ${rp(b.sisa)}?`, okText: 'Hapus bon', okClass: 'btn-danger' },
            );
            if (!ok) return;
            await hapusBon(b, role);
            scheduleSync(800);
            toast(`Bon dihapus oleh ${peranLabel(role)}`, 'ok', 3500);
            renderList();
          },
        }, 'Hapus bon ini')))
        : [empty('Tidak ada bon lagi untuk pelanggan ini.')]));
    }
    renderList();
    sheet({
      title: `Ubah / hapus bon · ${p0.nama}`,
      sub: `Dibuka oleh ${peranLabel(role)}. Perubahan dicatat di Sheets.`,
      body: h('div', { class: 'stack' },
        fNama.el, fTelp.el,
        h('button', {
          type: 'button',
          class: 'btn btn-outline btn--block',
          onclick: async () => {
            const nama = fNama.raw.replace(/\s+/g, ' ');
            if (!nama) {
              fNama.setError('Nama wajib diisi');
              return;
            }
            for (const b of bonsNow()) await ubahBon(b, { nama, telp: fTelp.raw }, role);
            scheduleSync(800);
            toast('Nama dan no. HP disimpan', 'ok');
          },
        }, 'Simpan nama & no. HP'),
        h('h3', { class: 'group-title' }, 'Bon dan pembayaran'),
        listBox),
      actions: [{ label: 'Tutup', class: 'btn-secondary' }],
    });
  }

  const offs = [onChange(render), onSync(render)];
  render();
  return {
    title: 'Catatan bon',
    el: h('div', { class: 'stack narrow' },
      sum,
      cari.el,
      listEl,
      h('div', null, toggleBtn),
      h('p', { class: 't-xs t-faint' }, 'Semua bon dan pembayarannya juga tercatat di sheet "Catatan Bon" dan "Pembayaran Bon".')),
    destroy: () => offs.forEach((f) => f()),
  };
}
