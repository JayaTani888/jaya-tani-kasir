// Printer struk. Dua cara:
//  1. 'bt'    — Bluetooth langsung dari aplikasi (Web Bluetooth, Android + Chrome,
//               printer Bluetooth LE). Printer dipilih SEKALI di Pengaturan, lalu
//               "terkunci": tersambung ulang otomatis selama aplikasi terbuka.
//               Mencetak tidak pernah memunculkan daftar printer.
//  2. 'rawbt' — lewat aplikasi RawBT (Android). Printer dipasangkan sekali di RawBT
//               dan diingat selamanya; cocok untuk hampir semua printer thermal.

import { state, setMeta } from './store.js';
import { strukEscPos } from './struk.js';

// Layanan (service) Bluetooth LE yang umum dipakai printer thermal murah.
const SERVICES = [
  '000018f0-0000-1000-8000-00805f9b34fb',
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
  '49535343-fe7d-4ae5-8fa9-9fafd205e455',
  '0000ff00-0000-1000-8000-00805f9b34fb',
  '0000ffe0-0000-1000-8000-00805f9b34fb',
  '0000fee7-0000-1000-8000-00805f9b34fb',
  '0000ae30-0000-1000-8000-00805f9b34fb',
  '0000ae00-0000-1000-8000-00805f9b34fb',
  '0000ff10-0000-1000-8000-00805f9b34fb',
  '0000af30-0000-1000-8000-00805f9b34fb',
];

let device = null;
let ch = null;
let status = 'none'; // none | connecting | connected | disconnected
let retryTimer = null;
let retryN = 0;
const subs = new Set();

export class PrinterError extends Error {
  constructor(msg, code = '') {
    super(msg);
    this.code = code;
  }
}

export const btSupported = () => typeof navigator !== 'undefined' && !!navigator.bluetooth;
/** Pengingat printer setelah aplikasi ditutup (perlu pengaturan Chrome di Android). */
export const canRemember = () => btSupported() && typeof navigator.bluetooth.getDevices === 'function';
export const printerMode = () => (state.meta.printer?.mode === 'rawbt' ? 'rawbt' : 'bt');
export const printerName = () => device?.name || state.meta.printer?.name || '';
export const hasPrinter = () => !!(device || state.meta.printer?.id);

export function printerStatus() {
  if (printerMode() === 'rawbt') return { mode: 'rawbt', status: 'rawbt', name: 'RawBT' };
  if (!hasPrinter()) return { mode: 'bt', status: 'none', name: '' };
  // Aplikasi baru dibuka dan HP tidak bisa mengingat printer: perlu disambungkan sekali lagi.
  if (!device && status !== 'connected') return { mode: 'bt', status: 'perluSambung', name: printerName() };
  return { mode: 'bt', status, name: printerName() };
}
export function onPrinter(fn) {
  subs.add(fn);
  return () => subs.delete(fn);
}
function setStatus(s) {
  status = s;
  subs.forEach((fn) => { try { fn(printerStatus()); } catch (e) { console.error(e); } });
}

async function savePrinter(patch) {
  await setMeta('printer', { ...(state.meta.printer || {}), ...patch });
}

export async function setPrinterMode(mode) {
  await savePrinter({ mode: mode === 'rawbt' ? 'rawbt' : 'bt' });
  setStatus(status);
}

async function findWritable(server) {
  const services = await server.getPrimaryServices();
  for (const svc of services) {
    let chars = [];
    try {
      chars = await svc.getCharacteristics();
    } catch { continue; }
    const c = chars.find((x) => x.properties.writeWithoutResponse) || chars.find((x) => x.properties.write);
    if (c) return c;
  }
  throw new PrinterError('Printer tersambung, tetapi jalur cetaknya tidak dikenali. Kemungkinan printer ini tidak mendukung Bluetooth LE — gunakan cara "Lewat aplikasi RawBT".', 'unsupported');
}

function onDisconnected() {
  ch = null;
  setStatus('disconnected');
  scheduleRetry();
}

async function open(dev) {
  if (device && device !== dev) device.removeEventListener('gattserverdisconnected', onDisconnected);
  device = dev;
  device.removeEventListener('gattserverdisconnected', onDisconnected);
  device.addEventListener('gattserverdisconnected', onDisconnected);
  setStatus('connecting');
  try {
    if (!dev.gatt.connected) await dev.gatt.connect();
    ch = await findWritable(dev.gatt);
  } catch (e) {
    ch = null;
    setStatus('disconnected');
    throw e;
  }
  retryN = 0;
  clearTimeout(retryTimer);
  setStatus('connected');
}

const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('waktu habis')), ms))]);

/** Sambung ulang diam-diam (tanpa daftar printer). true bila berhasil. */
async function reconnect() {
  if (ch && device?.gatt.connected) return true;
  try {
    if (!device && state.meta.printer?.id && canRemember()) {
      const list = await navigator.bluetooth.getDevices();
      const dev = list.find((d) => d.id === state.meta.printer.id);
      if (dev) device = dev;
    }
    if (!device) return false;
    await withTimeout(open(device), 10000);
    return true;
  } catch {
    if (status !== 'connected') setStatus('disconnected');
    return false;
  }
}

function scheduleRetry() {
  clearTimeout(retryTimer);
  if (printerMode() !== 'bt' || !device) return;
  const wait = [3000, 10000, 30000][retryN] ?? 60000;
  retryN++;
  retryTimer = setTimeout(async () => {
    if (document.visibilityState === 'visible' && !(await reconnect())) scheduleRetry();
    else if (document.visibilityState !== 'visible') scheduleRetry();
  }, wait);
}

/** Dipanggil sekali saat aplikasi dibuka. */
export function initPrinter() {
  if (printerMode() !== 'bt' || !btSupported() || !state.meta.printer?.id) return;
  setStatus('disconnected');
  reconnect().then((ok) => { if (!ok && device) scheduleRetry(); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && printerMode() === 'bt' && device && !(ch && device.gatt.connected)) {
      retryN = 0;
      reconnect();
    }
  });
}

/** Pilih printer dari daftar Bluetooth — hanya dari tombol di Pengaturan. */
export async function pickPrinter() {
  if (!btSupported()) throw new PrinterError('Cetak Bluetooth langsung hanya bisa di HP Android dengan Chrome. Gunakan cara "Lewat aplikasi RawBT" atau "Bagikan struk".', 'nobt');
  let dev;
  try {
    dev = await navigator.bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: SERVICES });
  } catch (e) {
    if (e.name === 'NotFoundError') throw new PrinterError('Tidak ada printer yang dipilih.', 'cancel');
    throw new PrinterError(`Bluetooth tidak bisa dipakai: ${e.message || e}`, 'bt');
  }
  try {
    await open(dev);
  } catch (e) {
    if (e instanceof PrinterError) throw e;
    throw new PrinterError(`Gagal tersambung ke printer: ${e.message || e}. Pastikan printer menyala dan dekat.`, 'connect');
  }
  await savePrinter({ id: dev.id, name: dev.name || 'Printer', mode: 'bt' });
  setStatus('connected');
  return printerName();
}

/** Lupakan printer yang dipilih. */
export async function forgetPrinter() {
  clearTimeout(retryTimer);
  try { device?.gatt.connected && device.gatt.disconnect(); } catch { /* abaikan */ }
  if (device) device.removeEventListener('gattserverdisconnected', onDisconnected);
  device = null;
  ch = null;
  await savePrinter({ id: null, name: null });
  setStatus('none');
}

async function send(bytes) {
  const size = 100;
  for (let i = 0; i < bytes.length; i += size) {
    const part = bytes.slice(i, i + size);
    if (ch.properties.writeWithoutResponse && ch.writeValueWithoutResponse) await ch.writeValueWithoutResponse(part);
    else await ch.writeValue(part);
    await new Promise((r) => setTimeout(r, 25)); // beri waktu printer memproses
  }
}

function toBase64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

/** Kirim ke aplikasi RawBT (harus dari ketukan tombol). */
function printRawBT(bytes) {
  window.location.href = `rawbt:base64,${toBase64(bytes)}`;
}

/** Cetak struk transaksi. Tidak pernah memunculkan daftar printer. */
export async function printStruk(trx) {
  const bytes = strukEscPos(trx);
  if (printerMode() === 'rawbt') {
    printRawBT(bytes);
    return;
  }
  if (!btSupported()) throw new PrinterError('Cetak Bluetooth langsung hanya bisa di HP Android dengan Chrome. Atur cara cetak di Pengaturan.', 'nobt');
  if (!hasPrinter()) throw new PrinterError('Printer belum dipilih. Sambungkan sekali di Pengaturan → Struk & printer.', 'notConnected');
  if (!(await reconnect())) {
    throw new PrinterError(
      device
        ? 'Printer tidak terjangkau. Pastikan printer menyala dan dekat, lalu coba lagi.'
        : 'Printer perlu disambungkan lagi (aplikasi baru dibuka). Buka Pengaturan → Sambungkan printer.',
      'notConnected',
    );
  }
  try {
    await send(bytes);
  } catch (e) {
    ch = null;
    setStatus('disconnected');
    throw new PrinterError(`Gagal mengirim ke printer: ${e.message || e}`, 'send');
  }
}
