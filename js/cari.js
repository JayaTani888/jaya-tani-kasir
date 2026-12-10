// Pencarian barang per kata ("aji 5", "npk 16") dan baris hasil yang dipakai di Kasir,
// Ubah data barang, dan Update stok.

import { h, icon, badge } from './ui.js';
import { activeItems, itemName, getStok, stokMenipis } from './store.js';
import { norm, priceLabel, stokText } from './format.js';

const pisah = (s) => norm(s).split(/[\s\-/,.()+]+/).filter(Boolean);

/** Barang yang cocok dengan semua kata yang diketik, paling cocok di atas. */
export function cariBarang(q, items = activeItems()) {
  const kata = pisah(q);
  if (!kata.length) return [];
  const hasil = [];
  for (const it of items) {
    const nama = itemName(it);
    const teks = [nama, it.tipe, it.kemasan, it.ukuran, it.bentukEcer].filter(Boolean).join(' ');
    const words = pisah(teks);
    const flat = norm(teks);
    let skor = 0;
    let cocok = true;
    for (const k of kata) {
      if (words.includes(k)) skor += 3;
      else if (words.some((w) => w.startsWith(k))) skor += 2;
      else if (k.length >= 3 && flat.includes(k)) skor += 1;
      else {
        cocok = false;
        break;
      }
    }
    if (!cocok) continue;
    if (norm(nama).startsWith(kata[0])) skor += 2;
    hasil.push({ it, skor });
  }
  return hasil
    .sort((a, b) => b.skor - a.skor || itemName(a.it).localeCompare(itemName(b.it), 'id'))
    .map((x) => x.it);
}

/** Chip stok: hijau biasa, oranye (bon-bg) bila hampir habis. */
export function stokBadge(it) {
  return badge(stokText(it, getStok(it)), stokMenipis(it) ? 'bon' : 'ok');
}

/** Baris barang: nama, harga, chip stok (DESIGN.md: .list-row; mockup UbahBarang). */
export function barisBarang(it, { onClick, chevron = false, href = null } = {}) {
  const tag = href ? 'a' : 'button';
  return h(tag, { class: 'list-row', type: tag === 'button' ? 'button' : null, href, onclick: onClick ? () => onClick(it) : null },
    h('span', { class: 'list-row__main' },
      h('span', { class: 'list-row__name' }, itemName(it)),
      h('span', { class: 'list-row__detail list-row__detail--sm' }, priceLabel(it))),
    h('span', { class: 'list-row__side' }, stokBadge(it), chevron ? h('span', { class: 'menu-row__chev' }, icon('chevRight', 20)) : null));
}
