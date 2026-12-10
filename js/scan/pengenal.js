// Pengenal gambar di HP (tanpa internet setelah diunduh sekali).
//
// Cara kerja: setiap foto diubah menjadi "sidik gambar" (deretan 1024 angka) oleh model
// MobileNetV3 kecil dari Google MediaPipe. Foto yang mirip menghasilkan sidik yang mirip.
// Saat scan, sidik foto kamera dibandingkan dengan sidik foto contoh tiap barang
// (diambil di formulir barang). Barang dengan kemiripan tertinggi = calon terkuat.
//
// File pengenal (±14 MB) diambil dari CDN saat pertama dipakai, lalu disimpan service worker.

import { state, setMeta, fotoList } from '../store.js';

const VER = '0.10.21';
const BASE = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VER}`;
const MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/image_embedder/mobilenet_v3_small/float32/1/mobilenet_v3_small.tflite';
/** Penanda model; sidik dari model berbeda tidak dibandingkan. */
export const MODEL_ID = 'mnv3s-1';

// Ambang keyakinan (kemiripan kosinus 0–1). Sengaja hati-hati: bila ragu, kasir memilih sendiri.
export const AMBANG = {
  yakin: 0.9, // calon teratas langsung dipilih bila ≥ ini …
  selisih: 0.06, // … dan unggul sejauh ini dari calon kedua
  mirip: 0.55, // di bawah ini dianggap tidak mirip
};

let embedderP = null;

/** Muat pengenal (sekali). Melempar galat bila belum pernah diunduh dan sedang offline. */
export function siapkanPengenal() {
  if (!embedderP) {
    embedderP = (async () => {
      const { FilesetResolver, ImageEmbedder } = await import(`${BASE}/vision_bundle.mjs`);
      const vision = await FilesetResolver.forVisionTasks(`${BASE}/wasm`);
      const embedder = await ImageEmbedder.createFromOptions(vision, {
        baseOptions: { modelAssetPath: MODEL_URL, delegate: 'CPU' },
        runningMode: 'IMAGE',
        l2Normalize: true,
        quantize: false,
      });
      if (!state.meta.pengenalSiap) await setMeta('pengenalSiap', true);
      return embedder;
    })().catch((e) => {
      embedderP = null;
      const offline = typeof navigator !== 'undefined' && !navigator.onLine;
      throw new Error(offline
        ? 'Pengenal gambar belum tersimpan di HP ini. Sambungkan internet sekali untuk mengunduhnya (±14 MB).'
        : `Pengenal gambar gagal dimuat (${e?.message || e}).`);
    });
  }
  return embedderP;
}

/** Sidik gambar dari kanvas/gambar. Hasil: Float32Array (panjang 1 setelah dinormalkan). */
export async function sidik(source) {
  const embedder = await siapkanPengenal();
  const r = embedder.embed(source);
  const v = r?.embeddings?.[0]?.floatEmbedding;
  if (!v || !v.length) throw new Error('Gambar tidak bisa dibaca');
  return normal(Float32Array.from(v));
}

function normal(v) {
  let s = 0;
  for (let i = 0; i < v.length; i++) s += v[i] * v[i];
  const n = Math.sqrt(s) || 1;
  for (let i = 0; i < v.length; i++) v[i] /= n;
  return v;
}

// ---- Simpan sidik secara ringkas: 1 angka = 1 byte (int8), lalu base64 (±1,4 KB per foto) ----

/** Satu atau beberapa sidik (mis. potongan penuh + potongan dekat) → teks, dipisah "|". */
export function kemas(v) {
  if (Array.isArray(v)) return v.map(kemasSatu).join('|');
  return kemasSatu(v);
}

function kemasSatu(v) {
  let max = 0;
  for (let i = 0; i < v.length; i++) max = Math.max(max, Math.abs(v[i]));
  const k = max ? 127 / max : 1;
  const b = new Int8Array(v.length);
  for (let i = 0; i < v.length; i++) b[i] = Math.round(v[i] * k);
  let s = '';
  const u = new Uint8Array(b.buffer);
  for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]);
  return btoa(s);
}

const cacheBuka = new Map(); // emb teks → [Float32Array, …]
/** Teks sidik → daftar vektor (satu foto bisa berisi beberapa potongan). */
export function buka(emb) {
  let vs = cacheBuka.get(emb);
  if (!vs) {
    vs = String(emb).split('|').filter(Boolean).map((part) => {
      const s = atob(part);
      const b = new Int8Array(s.length);
      for (let i = 0; i < s.length; i++) b[i] = (s.charCodeAt(i) << 24) >> 24;
      return normal(Float32Array.from(b));
    });
    cacheBuka.set(emb, vs);
    if (cacheBuka.size > 3000) cacheBuka.delete(cacheBuka.keys().next().value);
  }
  return vs;
}

function dot(a, b) {
  let s = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) s += a[i] * b[i];
  return s;
}

/** Jumlah foto contoh yang bisa dipakai (model sama, barangnya masih ada). */
export function jumlahContoh() {
  return fotoList().filter((f) => f.model === MODEL_ID && state.items.get(f.itemId) && !state.items.get(f.itemId).dihapus).length;
}

/**
 * Bandingkan sidik-sidik foto kamera (beberapa potongan) dengan semua foto contoh.
 * Hasil: [{ item, skor, foto }] urut dari yang paling mirip (paling banyak `n`).
 */
export function cocokkan(queries, n = 3) {
  const best = new Map();
  for (const f of fotoList()) {
    if (f.model !== MODEL_ID) continue;
    const it = state.items.get(f.itemId);
    if (!it || it.dihapus) continue;
    let s = -1;
    for (const v of buka(f.emb)) for (const q of queries) s = Math.max(s, dot(q, v));
    const cur = best.get(it.id);
    if (!cur || s > cur.skor) best.set(it.id, { item: it, skor: s, foto: f });
  }
  return [...best.values()].sort((a, b) => b.skor - a.skor).slice(0, n);
}

/** Apakah calon teratas cukup meyakinkan untuk langsung dipilih? */
export function yakin(hasil) {
  if (!hasil.length) return false;
  const [a, b] = hasil;
  return a.skor >= AMBANG.yakin && (!b || a.skor - b.skor >= AMBANG.selisih);
}
