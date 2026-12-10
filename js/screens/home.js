// Beranda (DESIGN.md bagian 6, mockup Main.dc.html): satu tombol Kasir besar, sisanya baris menu.

import { h, icon, menuRow, badge } from '../ui.js';
import { onChange, pelangganList } from '../store.js';
import { appVersion } from '../version.js';

export function HomeScreen() {
  const bonSlot = h('span', { class: 'list-row__side' });

  function update() {
    const n = pelangganList().length;
    bonSlot.replaceChildren(n ? badge(`${n} belum lunas`, 'bon') : h('span', { class: 'menu-row__chev' }, icon('chevRight', 22)));
  }

  const versionEl = h('span', { class: 'credit__ver' }, 'Versi …');
  appVersion().then((v) => { versionEl.textContent = v ? `Versi ${v}` : 'Versi belum diketahui'; });

  const el = h('div', { class: 'home' },
    h('a', { class: 'kasir-cta', href: '#/kasir' },
      h('span', { class: 'kasir-cta__icon' }, icon('cash', 36)),
      h('span', { class: 'kasir-cta__text' },
        h('span', { class: 'kasir-cta__title' }, 'Kasir'),
        h('span', { class: 'kasir-cta__sub' }, 'Mulai melayani pembeli')),
      icon('chevRight', 28, 2.5)),

    h('section', { class: 'stack stack--sm', 'aria-labelledby': 'g-barang' },
      h('h2', { class: 'group-title', id: 'g-barang' }, 'Kelola barang'),
      h('div', { class: 'card card--flush' },
        menuRow({ href: '#/barang-baru', iconName: 'plus', label: 'Barang baru' }),
        menuRow({ href: '#/ubah-barang', iconName: 'edit', label: 'Ubah data barang' }),
        menuRow({ href: '#/stok', iconName: 'box', label: 'Update stok' }))),

    h('section', { class: 'stack stack--sm', 'aria-labelledby': 'g-catatan' },
      h('h2', { class: 'group-title', id: 'g-catatan' }, 'Catatan'),
      h('div', { class: 'card card--flush' },
        menuRow({ href: '#/riwayat', iconName: 'clock', label: 'Riwayat transaksi' }),
        menuRow({ href: '#/bon', iconName: 'doc', tone: 'bon', label: 'Catatan bon', right: bonSlot }))),

    h('section', { class: 'stack stack--sm', 'aria-labelledby': 'g-lain' },
      h('h2', { class: 'group-title', id: 'g-lain' }, 'Lainnya'),
      h('div', { class: 'card card--flush' },
        menuRow({ href: '#/pengaturan', iconName: 'sliders', tone: 'muted', label: 'Pengaturan', sub: 'Tampilan, printer, admin (PIN)' }))),

    h('footer', { class: 'home__foot credit' },
      h('img', { class: 'credit__logo', src: 'icons/sinnu-kredit.svg', alt: 'Dibuat oleh Sinnu Daya Digital', height: 20 }),
      versionEl));

  const off = onChange(update);
  update();
  return { title: 'Beranda', el, destroy: off };
}
