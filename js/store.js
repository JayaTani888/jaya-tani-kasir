// Data barang, stok, transaksi, dan antrean sinkron.
//
// Cara kerja "semi online":
// - Setiap perubahan langsung disimpan di perangkat dan dimasukkan ke antrean (outbox).
// - Saat ada internet, antrean dikirim ke Google Sheets (lihat sync.js).
// - Stok = stok terakhir dari server + semua mutasi yang belum terkirim.
//   Mutasi dicatat sebagai tambah/kurang (bukan menimpa angka) agar aman
//   bila beberapa HP dipakai bersamaan saat offline.

import * as db from './db.js';
import { round, norm, fullName, fmtNum, localDate, stockUnit, metricLabel, variantTag } from './format.js';

export const state = { items: new Map(), outbox: [], meta: {} };

const listeners = new Set();
export function onChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
function emit() {
  twins = null;
  listeners.forEach((fn) => {
    try { fn(); } catch (e) { console.error(e); }
  });
}

// Semua perubahan data dijalankan berurutan agar tidak saling menimpa.
let chain = Promise.resolve();
function exclusive(fn) {
  const run = chain.then(fn);
  chain = run.catch(() => {});
  return run;
}

export function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 15) | 64;
  b[8] = (b[8] & 63) | 128;
  const x = [...b].map((v) => v.toString(16).padStart(2, '0')).join('');
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`;
}

function randomCode(n) {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return [...crypto.getRandomValues(new Uint8Array(n))].map((v) => abc[v % abc.length]).join('');
}

export async function init() {
  const [items, outbox, meta] = await Promise.all([db.getAll('items'), db.getAll('outbox'), db.getAll('meta')]);
  items.forEach((it) => state.items.set(it.id, it));
  state.outbox = outbox.sort((a, b) => a.seq - b.seq);
  meta.forEach((m) => { state.meta[m.key] = m.value; });
  if (!state.meta.deviceId) {
    await setMeta('deviceId', uuid());
    await setMeta('deviceCode', randomCode(3));
  }
}

export async function setMeta(key, value) {
  state.meta[key] = value;
  await db.tx(['meta'], (t) => { t.put('meta', { key, value }); });
}

export function activeItems() {
  return [...state.items.values()]
    .filter((it) => !it.dihapus)
    .sort((a, b) => a.nama.localeCompare(b.nama, 'id') || fullName(a).localeCompare(fullName(b), 'id'));
}

// ---- Nama tampilan: "AJI BASS 1 Liter"; kemasan hanya ditambahkan bila ada kembaran ----
let twins = null;
const twinKey = (it) => `${norm(it.nama)}|${norm(metricLabel(it))}`;
function twinCounts() {
  if (!twins) {
    twins = new Map();
    for (const it of state.items.values()) if (!it.dihapus) twins.set(twinKey(it), (twins.get(twinKey(it)) || 0) + 1);
  }
  return twins;
}

/** Nama barang untuk ditampilkan di aplikasi (bukan untuk spreadsheet). */
export function itemName(it) {
  if (!it) return '';
  const m = metricLabel(it);
  let s = m ? `${it.nama} ${m}` : it.nama;
  if (!it.dihapus && (twinCounts().get(twinKey(it)) || 0) > 1) {
    const tag = variantTag(it);
    if (tag) s += ` · ${tag}`;
  }
  return s;
}

/** Daftar nilai unik (untuk dropdown Tipe, Kemasan, Satuan, dst.) + nilai bawaan. */
export function distinct(field, defaults = []) {
  const seen = new Map();
  const add = (v) => {
    const s = String(v ?? '').trim();
    if (s && !seen.has(norm(s))) seen.set(norm(s), s);
  };
  for (const it of state.items.values()) if (!it.dihapus) add(it[field]);
  defaults.forEach(add);
  return [...seen.values()].sort((a, b) => a.localeCompare(b, 'id'));
}

export function getStok(it) {
  if (!it) return 0;
  let s = Number(it.stokServer) || 0;
  for (const op of state.outbox) if (op.type === 'mutasi' && op.data.itemId === it.id) s += op.data.delta;
  return round(s, 6);
}

const ITEM_FIELDS = [
  'id', 'tipe', 'nama', 'berkemasan', 'kemasan', 'beratVolume', 'satuan', 'hargaKemasan', 'bisaEcer',
  'hargaEcer', 'isiEcer', 'bentukEcer', 'harga', 'ukuran', 'dihapus', 'updatedAt', 'deviceId',
];
function wireItem(it) {
  const o = {};
  ITEM_FIELDS.forEach((k) => { o[k] = it[k] ?? null; });
  return o;
}

function dupKey(d) {
  return d.berkemasan
    ? ['k', norm(d.tipe), norm(d.nama), norm(d.kemasan), Number(d.beratVolume) || '', norm(d.satuan)].join('|')
    : ['u', norm(d.tipe), norm(d.nama), norm(d.ukuran)].join('|');
}
export function findDuplicate(d, excludeId) {
  const key = dupKey(d);
  for (const it of state.items.values()) if (!it.dihapus && it.id !== excludeId && dupKey(it) === key) return it;
  return null;
}

function queueOps(t, ops) {
  ops.forEach((op) => {
    const r = t.add('outbox', op);
    r.onsuccess = () => { op.seq = r.result; };
  });
}

export function saveItem(data) {
  return exclusive(async () => {
    const now = Date.now();
    const prev = data.id ? state.items.get(data.id) : null;
    const item = {
      ...(prev || { stokServer: 0, dihapus: false }),
      ...data,
      id: data.id || uuid(),
      updatedAt: now,
      deviceId: state.meta.deviceId,
    };
    const op = { opId: uuid(), type: 'item', data: wireItem(item), createdAt: now };
    await db.tx(['items', 'outbox'], (t) => {
      t.put('items', item);
      queueOps(t, [op]);
    });
    state.items.set(item.id, item);
    state.outbox.push(op);
    emit();
    return item;
  });
}

export function deleteItem(id) {
  return saveItem({ id, dihapus: true });
}

function mutasiOp(src, { jenis, delta, ket, trxId = null }, now = Date.now()) {
  return {
    opId: uuid(),
    type: 'mutasi',
    createdAt: now,
    data: {
      id: uuid(),
      waktu: now,
      itemId: src.id,
      tipe: src.tipe,
      nama: fullName(src),
      jenis,
      ket,
      delta: round(delta, 6),
      satuanStok: stockUnit(src),
      deviceId: state.meta.deviceId,
      deviceCode: state.meta.deviceCode,
      trxId,
    },
  };
}

/** jenis: 'tambah' | 'koreksi'. delta dalam satuan dasar stok. */
export function changeStock(item, { jenis, delta, ket }) {
  return exclusive(async () => {
    const op = mutasiOp(item, { jenis, delta, ket });
    await db.tx(['outbox'], (t) => queueOps(t, [op]));
    state.outbox.push(op);
    emit();
  });
}

/**
 * Simpan transaksi. bayar = uang diterima (null = uang pas).
 * Bila uang kurang, wajib ada bon = { nama, telp } → sisanya dicatat sebagai bon.
 */
export function saveTransaksi(lines, bayar, bon = null) {
  return exclusive(async () => {
    const now = new Date();
    const ms = now.getTime();
    const tanggal = localDate(now);
    const total = lines.reduce((a, l) => a + l.subtotal, 0);
    const paid = bayar == null ? total : Math.max(0, Math.round(bayar));
    const sisa = Math.max(0, total - paid);
    if (sisa > 0 && !(bon && String(bon.nama || '').trim())) throw new Error('Uang kurang: isi nama untuk catatan bon');
    const c = state.meta.trxCounter;
    const n = c && c.tanggal === tanggal ? c.n + 1 : 1;
    const noTrx = `${tanggal.slice(2).replace(/-/g, '')}-${state.meta.deviceCode}-${String(n).padStart(3, '0')}`;
    const trx = {
      id: uuid(),
      noTrx,
      waktu: ms,
      tanggal,
      total,
      bayar: paid,
      kembalian: Math.max(0, paid - total),
      bon: sisa > 0 ? { id: uuid(), nama: String(bon.nama).trim(), telp: String(bon.telp || '').trim(), sisa } : null,
      deviceId: state.meta.deviceId,
      deviceCode: state.meta.deviceCode,
      lines: lines.map((l) => ({
        itemId: l.itemId, tipe: l.tipe, nama: l.nama, variant: l.variant, label: l.label, mode: l.mode,
        qty: l.qty, unit: l.unit, price: l.price, priceNormal: l.priceNormal ?? l.price, subtotal: l.subtotal, isi: l.isi ?? 1,
      })),
    };
    const ops = [{ opId: uuid(), type: 'transaksi', data: trx, createdAt: ms }];
    for (const l of lines) {
      const src = state.items.get(l.itemId) || {
        id: l.itemId, tipe: l.tipe, nama: l.nama, berkemasan: l.berkemasan, kemasan: l.kemasan, ukuran: l.ukuran,
      };
      const delta = l.mode === 'ecer' ? -(l.qty / l.isi) : -l.qty;
      ops.push(mutasiOp(src, { jenis: 'jual', delta, ket: `Terjual ${fmtNum(l.qty)} ${l.unit} (${noTrx})`, trxId: trx.id }, ms));
    }
    const counter = { tanggal, n };
    await db.tx(['transactions', 'outbox', 'meta'], (t) => {
      t.put('transactions', { ...trx, synced: false });
      queueOps(t, ops);
      t.put('meta', { key: 'trxCounter', value: counter });
    });
    state.meta.trxCounter = counter;
    state.outbox.push(...ops);
    emit();
    return trx;
  });
}

export function getTransaksiByDate(tanggal) {
  return db.getAllByIndex('transactions', 'tanggal', tanggal);
}

// ---- Catatan bon ----
// Daftar bon dari server (disimpan di meta 'bons') + bon/pembayaran yang belum terkirim.

export function bonList() {
  const map = new Map((state.meta.bons || []).map((b) => [b.id, { ...b, bayar: [...(b.bayar || [])], pending: false }]));
  for (const op of state.outbox) {
    if (op.type !== 'transaksi' || !op.data.bon || map.has(op.data.bon.id)) continue;
    const d = op.data;
    map.set(d.bon.id, {
      id: d.bon.id, trxId: d.id, noTrx: d.noTrx, waktu: d.waktu, nama: d.bon.nama, telp: d.bon.telp,
      total: d.total, bayarAwal: d.bayar, dibayar: d.bayar, sisa: d.bon.sisa, lunasPada: null, bayar: [], pending: true,
    });
  }
  // Perubahan yang belum terkirim diterapkan berurutan.
  for (const op of state.outbox) {
    const d = op.data;
    if (op.type === 'bayarBon') {
      const b = map.get(d.bonId);
      if (!b) continue;
      b.bayar.push({ id: d.id, jumlah: d.jumlah, waktu: d.waktu, deviceCode: d.deviceCode, pending: true });
      b.dibayar += d.jumlah;
      b.sisa = Math.max(0, b.sisa - d.jumlah);
      if (b.sisa <= 0 && !b.lunasPada) b.lunasPada = d.waktu;
      b.pending = true;
    } else if (op.type === 'hapusBayarBon') {
      const b = map.get(d.bonId);
      const p = b?.bayar.find((x) => x.id === d.payId);
      if (!p) continue;
      b.bayar = b.bayar.filter((x) => x !== p);
      b.dibayar -= p.jumlah;
      b.sisa = Math.max(0, b.total - b.dibayar);
      if (b.sisa > 0) b.lunasPada = null;
      b.pending = true;
    } else if (op.type === 'ubahBon') {
      const b = map.get(d.bonId);
      if (!b) continue;
      b.nama = d.nama;
      b.telp = d.telp;
      b.pending = true;
    } else if (op.type === 'hapusBon') {
      map.delete(d.bonId);
    } else if (op.type === 'batalTrx') {
      for (const [id, b] of map) if (b.trxId === d.trxId) map.delete(id);
    }
  }
  return [...map.values()].sort((a, b) => b.waktu - a.waktu);
}

// ---- Admin (perlu PIN): batalkan transaksi, ubah/hapus bon ----

const PERAN = { dev: 'adm. dev', user: 'adm. user' };
export const peranLabel = (r) => PERAN[r] || r;

async function sha256Hex(s) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
export const pinHash = (role, pin) => sha256Hex(`${state.meta.pins?.salt || ''}|${role}|${pin}`);

/** Cocokkan PIN dengan adm. dev atau adm. user. Hasil: 'dev' | 'user' | null. */
export async function verifyPin(pin, roles = ['dev', 'user']) {
  const p = state.meta.pins;
  if (!p?.salt) return null;
  for (const r of roles) if (p[r] && (await pinHash(r, String(pin))) === p[r]) return r;
  return null;
}
export const pinsReady = () => !!(state.meta.pins?.salt && (state.meta.pins.dev || state.meta.pins.user));

function adminOp(type, data) {
  const now = Date.now();
  return { opId: uuid(), type, createdAt: now, data: { ...data, waktu: now, deviceId: state.meta.deviceId, deviceCode: state.meta.deviceCode } };
}
async function queue(ops) {
  await db.tx(['outbox'], (t) => queueOps(t, ops));
  state.outbox.push(...ops);
  emit();
}

/** Batalkan transaksi: stok dikembalikan, bon transaksi itu ikut terhapus. */
export function batalTransaksi(trx, by, alasan = '') {
  return exclusive(async () => {
    const now = Date.now();
    const ops = [adminOp('batalTrx', { trxId: trx.id, noTrx: trx.noTrx, bonId: trx.bon?.id || null, by, alasan })];
    for (const l of trx.lines || []) {
      const it = state.items.get(l.itemId);
      const isi = l.isi ?? (l.mode === 'ecer' ? Number(it?.isiEcer) || 1 : 1);
      const src = it || { id: l.itemId, tipe: l.tipe, nama: l.nama, berkemasan: l.mode !== 'ukuran', kemasan: l.unit, ukuran: l.unit };
      const delta = l.mode === 'ecer' ? l.qty / isi : l.qty;
      ops.push(mutasiOp(src, { jenis: 'batal', delta, ket: `Batal ${trx.noTrx}: kembali ${fmtNum(l.qty)} ${l.unit}`, trxId: trx.id }, now));
    }
    const batal = { waktu: now, by, alasan };
    await db.tx(['transactions', 'outbox'], (t) => {
      t.put('transactions', { ...trx, batal });
      queueOps(t, ops);
    });
    state.outbox.push(...ops);
    emit();
    return { ...trx, batal };
  });
}

export const hapusBon = (bon, by, alasan = '') => exclusive(() => queue([adminOp('hapusBon', { bonId: bon.id, trxId: bon.trxId, nama: bon.nama, by, alasan })]));
export const ubahBon = (bon, { nama, telp }, by) => exclusive(() => queue([adminOp('ubahBon', { bonId: bon.id, nama, telp, by })]));
export const hapusBayarBon = (bon, pay, by) => exclusive(() => queue([adminOp('hapusBayarBon', { bonId: bon.id, payId: pay.id, jumlah: pay.jumlah, by })]));

/** adm. dev mengganti PIN adm. user (berlaku langsung di HP ini, lalu dikirim ke spreadsheet). */
export function setUserPin(newPin, devPin) {
  return exclusive(async () => {
    const op = adminOp('setPin', { role: 'user', pin: String(newPin), devPin: String(devPin), by: 'dev' });
    const pins = { ...state.meta.pins, user: await pinHash('user', newPin) };
    await db.tx(['outbox', 'meta'], (t) => {
      queueOps(t, [op]);
      t.put('meta', { key: 'pins', value: pins });
    });
    state.meta.pins = pins;
    state.outbox.push(op);
    emit();
  });
}

/** Catat pembayaran (cicilan / pelunasan) sebuah bon. */
export function bayarBon(bon, jumlah) {
  return exclusive(async () => {
    const now = Date.now();
    const op = {
      opId: uuid(),
      type: 'bayarBon',
      createdAt: now,
      data: {
        id: uuid(), bonId: bon.id, trxId: bon.trxId, noTrx: bon.noTrx, nama: bon.nama,
        jumlah: Math.round(jumlah), waktu: now, deviceId: state.meta.deviceId, deviceCode: state.meta.deviceCode,
      },
    };
    await db.tx(['outbox'], (t) => queueOps(t, [op]));
    state.outbox.push(op);
    emit();
  });
}

function normalizeServerItem(s) {
  const num = (v) => (v === '' || v == null || isNaN(Number(v)) ? null : Number(v));
  const str = (v) => (v == null ? '' : String(v));
  return {
    id: str(s.id), tipe: str(s.tipe), nama: str(s.nama),
    berkemasan: !!s.berkemasan, kemasan: str(s.kemasan) || null, beratVolume: num(s.beratVolume), satuan: str(s.satuan) || null,
    hargaKemasan: num(s.hargaKemasan), bisaEcer: !!s.bisaEcer, hargaEcer: num(s.hargaEcer),
    isiEcer: num(s.isiEcer), bentukEcer: str(s.bentukEcer) || null,
    harga: num(s.harga), ukuran: str(s.ukuran) || null,
    dihapus: !!s.dihapus, updatedAt: num(s.updatedAt), deviceId: str(s.deviceId) || null,
    stokServer: num(s.stok) || 0,
  };
}

/**
 * Terapkan balasan server: buang operasi yang sudah diterima dari antrean,
 * lalu ganti data barang dengan versi server (kecuali yang masih punya
 * perubahan lokal yang belum terkirim).
 */
function normalizeServerBon(s) {
  const n = (v) => (v === '' || v == null || isNaN(Number(v)) ? 0 : Number(v));
  return {
    id: String(s.id || ''), trxId: String(s.trxId || ''), noTrx: String(s.noTrx || ''), waktu: n(s.waktu),
    nama: String(s.nama || ''), telp: String(s.telp || ''), total: n(s.total), bayarAwal: n(s.bayarAwal), dibayar: n(s.dibayar), sisa: n(s.sisa),
    lunasPada: s.lunasPada ? n(s.lunasPada) : null,
    bayar: Array.isArray(s.bayar) ? s.bayar.map((p) => ({ id: String(p.id), jumlah: n(p.jumlah), waktu: n(p.waktu), deviceCode: String(p.deviceCode || '') })) : [],
  };
}

export function applySync(appliedIds, serverItems, serverBons = null, serverPins = null) {
  return exclusive(async () => {
    if (Array.isArray(serverBons)) {
      const bons = serverBons.map(normalizeServerBon).filter((b) => b.id);
      state.meta.bons = bons;
      await db.tx(['meta'], (t) => { t.put('meta', { key: 'bons', value: bons }); });
    }
    // PIN dari server hanya diterima bila tidak ada penggantian PIN yang belum terkirim.
    if (serverPins?.salt && !state.outbox.some((o) => o.type === 'setPin' && !appliedIds.includes(o.opId))) {
      state.meta.pins = serverPins;
      await db.tx(['meta'], (t) => { t.put('meta', { key: 'pins', value: serverPins }); });
    }
    const applied = new Set(appliedIds);
    const done = state.outbox.filter((o) => applied.has(o.opId));
    const remaining = state.outbox.filter((o) => !applied.has(o.opId));
    const pendingItemIds = new Set(remaining.filter((o) => o.type === 'item').map((o) => o.data.id));
    const next = new Map();
    for (const s of serverItems) {
      const srv = normalizeServerItem(s);
      if (!srv.id) continue;
      const local = state.items.get(srv.id);
      next.set(srv.id, local && pendingItemIds.has(srv.id) ? { ...local, stokServer: srv.stokServer } : srv);
    }
    for (const [id, local] of state.items) if (!next.has(id) && pendingItemIds.has(id)) next.set(id, local);
    const trxIds = done.filter((o) => o.type === 'transaksi').map((o) => o.data.id);
    await db.tx(['items', 'outbox', 'transactions'], (t) => {
      t.store('items').clear();
      next.forEach((v) => t.put('items', v));
      done.forEach((o) => t.del('outbox', o.seq));
      const ts = t.store('transactions');
      trxIds.forEach((id) => {
        const r = ts.get(id);
        r.onsuccess = () => {
          if (r.result && !r.result.synced) ts.put({ ...r.result, synced: true });
        };
      });
    });
    state.items = next;
    state.outbox = remaining;
    emit();
  });
}
