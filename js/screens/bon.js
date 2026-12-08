// Catatan Bon: daftar pembeli yang belum lunas + pencatatan pembayaran/cicilan.

import { h, icon, textField, toast, modal, confirmDialog } from '../ui.js';
import { bonList, bayarBon, onChange, hapusBon, ubahBon, hapusBayarBon, peranLabel } from '../store.js';
import { askPin } from '../admin.js';
import { scheduleSync, onSync } from '../sync.js';
import { rp, norm, fmtDateLong, localDate, fmtTime } from '../format.js';

export function BonScreen() {
  let tab = 'belum'; // 'belum' | 'lunas'
  const search = textField({ label: 'Cari nama' });
  search.input.addEventListener('input', render);

  const tabBelum = h('button', { type: 'button', class: 'seg-btn', onclick: () => { tab = 'belum'; render(); } }, 'Belum lunas');
  const tabLunas = h('button', { type: 'button', class: 'seg-btn', onclick: () => { tab = 'lunas'; render(); } }, 'Lunas (30 hari)');
  const sum = h('div', { class: 'card day-sum' });
  const listEl = h('div', { class: 'bon-list' });

  function pay(b) {
    const f = textField({ label: 'Jumlah dibayar', mode: 'money', value: b.sisa });
    const quick = h('div', { class: 'quick' },
      h('button', { type: 'button', class: 'chip', onclick: () => { f.value = b.sisa; f.setError(null); } }, `Lunas ${rp(b.sisa)}`));
    modal({
      title: `Bayar bon · ${b.nama}`,
      body: h('div', { class: 'form' },
        h('div', { class: 'info-row' }, h('span', null, 'Sisa bon ', h('b', null, rp(b.sisa))), h('span', { class: 'muted' }, `No. ${b.noTrx}`)),
        f.el, quick),
      actions: [
        { label: 'Batal', class: 'btn-cancel' },
        {
          label: 'Simpan',
          class: 'btn-save',
          onClick: async () => {
            const v = f.value;
            if (!(v > 0)) {
              f.setError('Isi jumlah yang dibayar');
              return false;
            }
            if (v > b.sisa) {
              f.setError(`Lebih besar dari sisa bon (${rp(b.sisa)})`);
              return false;
            }
            try {
              await bayarBon(b, v);
            } catch (e) {
              toast(`Gagal menyimpan: ${e.message || e}`, 'err', 5000);
              return false;
            }
            const sisa = b.sisa - v;
            toast(sisa > 0 ? `Pembayaran ${rp(v)} dicatat · sisa ${rp(sisa)}` : `Bon ${b.nama} lunas`, 'ok', 3500);
            scheduleSync(800);
            return true;
          },
        },
      ],
    });
  }

  function card(b) {
    const tglBelanja = localDate(new Date(b.waktu));
    const telp = String(b.telp || '').trim();
    return h('div', { class: `card bon-card ${b.sisa > 0 ? '' : 'lunas'}` },
      h('div', { class: 'bon-head' },
        h('div', null,
          h('b', { class: 'bon-nama' }, b.nama),
          telp ? h('a', { class: 'bon-telp', href: `tel:${telp.replace(/[^\d+]/g, '')}` }, icon('phone', 15), telp) : null),
        h('div', { class: 'bon-sisa' },
          b.sisa > 0 ? h('span', { class: 'muted small' }, 'Sisa') : h('span', { class: 'badge' }, 'Lunas'),
          b.sisa > 0 ? h('b', null, rp(b.sisa)) : null)),
      h('div', { class: 'muted small' },
        `${fmtDateLong(tglBelanja)} ${fmtTime(b.waktu)} · No. ${b.noTrx} · Belanja ${rp(b.total)} · Sudah dibayar ${rp(b.dibayar)}`,
        b.pending ? h('span', { class: 'badge wait' }, 'Menunggu dikirim') : null),
      h('div', { class: 'bon-actions' },
        b.sisa > 0 ? h('button', { type: 'button', class: 'btn btn-save btn-sm', onclick: () => pay(b) }, 'Bayar') : h('span'),
        h('button', { type: 'button', class: 'btn btn-ghost btn-sm', onclick: () => kelola(b) }, icon('edit', 16), 'Ubah / Hapus')));
  }

  // ---- Admin: ubah nama/telp, hapus pembayaran, hapus bon (perlu PIN) ----
  async function kelola(b0) {
    const role = await askPin({ title: 'Ubah / hapus bon', note: `${b0.nama} · No. ${b0.noTrx}` });
    if (!role) return;
    const cur = () => bonList().find((x) => x.id === b0.id);
    const b = cur();
    if (!b) return;
    const fNama = textField({ label: 'Atas nama', value: b.nama });
    const fTelp = textField({ label: 'No. telp (opsional)', type: 'tel', value: b.telp });
    fTelp.input.setAttribute('inputmode', 'tel');
    const payList = h('div', { class: 'pay-list' });
    let m = null;
    const renderPays = () => {
      const bb = cur();
      const pays = bb ? bb.bayar : [];
      payList.replaceChildren(...(pays.length
        ? pays.map((p) => h('div', { class: 'pay-item' },
          h('span', null, h('b', null, rp(p.jumlah)), h('span', { class: 'muted small' }, ` · ${fmtDateLong(localDate(new Date(p.waktu)))} ${fmtTime(p.waktu)}`)),
          h('button', {
            type: 'button',
            class: 'btn btn-ghost btn-sm danger-text',
            onclick: async () => {
              const ok = await confirmDialog(`Hapus pembayaran ${rp(p.jumlah)}? Sisa bon akan bertambah lagi.`, { title: 'Hapus pembayaran', okText: 'Hapus', okClass: 'btn-cancel' });
              if (!ok) return;
              await hapusBayarBon(bb, p, role);
              scheduleSync(800);
              toast(`Pembayaran ${rp(p.jumlah)} dihapus`, 'ok');
              renderPays();
            },
          }, icon('trash', 16), 'Hapus')))
        : [h('p', { class: 'muted small' }, 'Belum ada pembayaran cicilan.')]));
    };
    renderPays();
    const hapusBtn = h('button', {
      type: 'button',
      class: 'btn btn-cancel btn-sm',
      onclick: async () => {
        const ok = await confirmDialog(
          `Hapus bon ${b.nama} (sisa ${rp(cur()?.sisa ?? b.sisa)})? Penjualannya tetap tercatat; hanya catatan hutangnya yang dihapus. Bila penjualannya juga dobel, batalkan transaksinya di Riwayat Transaksi.`,
          { title: 'Hapus bon', okText: 'Hapus bon', okClass: 'btn-cancel' },
        );
        if (!ok) return;
        await hapusBon(b, role);
        scheduleSync(800);
        toast(`Bon ${b.nama} dihapus oleh ${peranLabel(role)}`, 'ok', 3500);
        m?.close();
      },
    }, icon('trash', 16), 'Hapus bon ini');
    m = modal({
      title: `Kelola bon · ${b.nama}`,
      body: h('div', { class: 'form' },
        h('div', { class: 'muted small' }, `No. ${b.noTrx} · Belanja ${rp(b.total)} · Dibayar saat belanja ${rp(b.bayarAwal ?? 0)}`),
        h('h3', { class: 'sub-h' }, 'Nama & no. telp'), fNama.el, fTelp.el,
        h('div', { class: 'actions start' }, h('button', {
          type: 'button',
          class: 'btn btn-save btn-sm',
          onclick: async () => {
            const nm = fNama.raw;
            if (!nm) { fNama.setError('Nama wajib diisi'); return; }
            await ubahBon(b, { nama: nm, telp: fTelp.raw }, role);
            scheduleSync(800);
            toast('Nama & no. telp disimpan', 'ok');
          },
        }, 'Simpan nama & telp')),
        h('h3', { class: 'sub-h' }, 'Pembayaran cicilan'), payList,
        h('h3', { class: 'sub-h' }, 'Hapus bon'), h('div', { class: 'actions start' }, hapusBtn)),
      actions: [{ label: 'Tutup', class: 'btn-ghost' }],
    });
  }

  function render() {
    const all = bonList();
    const q = norm(search.value);
    const open = all.filter((b) => b.sisa > 0);
    const rows = (tab === 'belum' ? open : all.filter((b) => b.sisa <= 0))
      .filter((b) => !q || norm(`${b.nama} ${b.telp} ${b.noTrx}`).includes(q));
    tabBelum.classList.toggle('on', tab === 'belum');
    tabLunas.classList.toggle('on', tab === 'lunas');
    const piutang = open.reduce((a, b) => a + b.sisa, 0);
    const orang = new Set(open.map((b) => norm(b.nama))).size;
    sum.replaceChildren(
      h('div', null, h('div', { class: 'muted small' }, 'Total bon belum lunas'), h('div', { class: 'big' }, rp(piutang))),
      h('div', { class: 'muted' }, `${open.length} bon · ${orang} orang`));
    listEl.replaceChildren(...(rows.length
      ? rows.map(card)
      : [h('p', { class: 'muted empty' }, tab === 'belum' ? (q ? 'Tidak ditemukan.' : 'Tidak ada bon yang belum lunas.') : 'Belum ada bon lunas dalam 30 hari terakhir.')]));
  }

  const offs = [onChange(render), onSync(render)];
  render();
  return {
    title: 'Catatan Bon',
    el: h('div', { class: 'page-bon' },
      sum,
      h('div', { class: 'seg' }, tabBelum, tabLunas),
      search.el,
      listEl,
      h('p', { class: 'muted small foot' }, 'Semua bon dan pembayarannya juga tercatat di sheet “Catatan Bon” dan “Pembayaran Bon”.')),
    destroy: () => offs.forEach((f) => f()),
  };
}
