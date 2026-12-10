// Layar kamera untuk scan barang (DESIGN.md bagian 6 "Scan barang dengan kamera").
//
// Dua pemakaian:
//  - bukaScanner({ onPilih })        : di Kasir. Foto kemasan → barang dikenali → kartu barang di Kasir.
//  - ambilFotoContoh({ nama, sisa }) : di formulir barang. Mengambil foto contoh untuk dikenali nanti.
//
// Urutan mengenali: (1) pengenal di HP memakai foto contoh (offline), (2) bila tidak yakin dan ada
// internet + AI online sudah diatur di spreadsheet, foto dikirim ke AI Gemini lewat Apps Script.

import { h, icon, addOverlay, searchBox, empty } from '../ui.js';
import { state, itemName, addFoto, fotosBarang, MAKS_FOTO_PER_BARANG } from '../store.js';
import { priceLabel } from '../format.js';
import { cariBarang, barisBarang } from '../cari.js';
import { kenaliOnline, aiOnlineAktif, scheduleSync } from '../sync.js';
import { siapkanPengenal, sidik, kemas, cocokkan, yakin, jumlahContoh, MODEL_ID, AMBANG } from './pengenal.js';

// ---------- Kamera dan potongan gambar ----------

async function mulaiKamera(video) {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error(window.isSecureContext ? 'Browser ini tidak bisa membuka kamera.' : 'Kamera hanya bisa dibuka lewat alamat https.');
  }
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 960 } },
    });
  } catch (e) {
    if (e.name === 'NotAllowedError') throw new Error('Izin kamera ditolak. Ketuk ikon gembok di samping alamat situs, izinkan Kamera, lalu buka lagi.');
    if (e.name === 'NotFoundError' || e.name === 'OverconstrainedError') throw new Error('Kamera tidak ditemukan di HP ini.');
    if (e.name === 'NotReadableError') throw new Error('Kamera sedang dipakai aplikasi lain. Tutup aplikasi itu lalu coba lagi.');
    throw new Error(`Kamera tidak bisa dibuka (${e.message || e.name}).`);
  }
  video.srcObject = stream;
  await video.play().catch(() => {});
  return stream;
}

const kanvas = (w, hgt = w) => Object.assign(document.createElement('canvas'), { width: w, height: hgt });
const jepit = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** Bagian video yang ada di dalam bingkai persegi (video tampil "cover"). */
function kotakVideo(video, frame) {
  const vr = video.getBoundingClientRect();
  const fr = frame.getBoundingClientRect();
  const iw = video.videoWidth;
  const ih = video.videoHeight;
  const sc = Math.max(vr.width / iw, vr.height / ih);
  const offX = (vr.width - iw * sc) / 2;
  const offY = (vr.height - ih * sc) / 2;
  const ss = Math.min(fr.width / sc, iw, ih);
  return {
    sx: jepit((fr.left - vr.left - offX) / sc, 0, iw - ss),
    sy: jepit((fr.top - vr.top - offY) / sc, 0, ih - ss),
    ss, iw, ih,
  };
}

/** Potongan untuk pengenal (2 jarak), gambar kecil, dan JPEG untuk AI online. */
function potong(src, { sx, sy, ss, iw, ih }) {
  const gambar = (x, y, s, size) => {
    const c = kanvas(size);
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(src, x, y, s, s, 0, 0, size, size);
    return c;
  };
  const penuh = gambar(sx, sy, ss, 256);
  const t = ss * 0.8;
  const ketat = gambar(sx + (ss - t) / 2, sy + (ss - t) / 2, t, 256);
  const thumb = gambar(sx, sy, ss, 96).toDataURL('image/jpeg', 0.72);
  const e = Math.min(ss * 1.25, iw, ih);
  const ex = jepit(sx - (e - ss) / 2, 0, iw - e);
  const ey = jepit(sy - (e - ss) / 2, 0, ih - e);
  const jpeg = gambar(ex, ey, e, Math.min(640, Math.round(e))).toDataURL('image/jpeg', 0.8).split(',')[1];
  return { penuh, ketat, thumb, jpeg };
}

function bacaFile(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth;
      const hh = img.naturalHeight;
      const ss = Math.min(w, hh);
      const hasil = potong(img, { sx: (w - ss) / 2, sy: (hh - ss) / 2, ss, iw: w, ih: hh });
      URL.revokeObjectURL(url);
      resolve(hasil);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Foto tidak bisa dibuka'));
    };
    img.src = url;
  });
}

// ---------- Kerangka layar kamera ----------

function layarKamera({ judul, petunjuk, kanan = null, onTutup }) {
  const video = h('video', { class: 'scanner__video', playsinline: true, muted: true, autoplay: true, 'aria-hidden': 'true' });
  video.muted = true;
  const frame = h('div', { class: 'scanner__frame', 'aria-hidden': 'true' });
  const status = h('p', { class: 'scanner__status', role: 'status', 'aria-live': 'polite' });
  const shutter = h('button', { type: 'button', class: 'scanner__shutter', 'aria-label': 'Ambil foto' });
  const fileIn = h('input', { type: 'file', accept: 'image/*', hidden: true });
  const galeri = h('button', { type: 'button', class: 'btn-link scanner__alt', onclick: () => fileIn.click() }, icon('image', 20), 'Galeri');
  const count = h('span', { class: 'scanner__count' });
  const panel = h('section', { class: 'scanner__panel', hidden: true, 'aria-live': 'polite' });
  const closeBtn = h('button', { type: 'button', class: 'scanner__close', 'aria-label': 'Tutup kamera' }, icon('x', 24, 2.5));
  const el = h('div', { class: 'scanner', role: 'dialog', 'aria-modal': 'true', 'aria-label': judul },
    h('div', { class: 'scanner__head' }, closeBtn, h('h2', { class: 'scanner__title' }, judul), count),
    h('p', { class: 'scanner__hint' }, petunjuk),
    h('div', { class: 'scanner__view' }, video, frame),
    h('div', { class: 'scanner__foot' },
      status,
      h('div', { class: 'scanner__bar' }, h('span', null, galeri), shutter, h('span', null, kanan)),
      fileIn),
    panel);

  let stream = null;
  let tutup = false;
  function close() {
    if (tutup) return;
    tutup = true;
    stream?.getTracks().forEach((t) => t.stop());
    el.remove();
    lepas();
    document.removeEventListener('keydown', onKey);
    onTutup?.();
  }
  function onKey(e) {
    if (e.key === 'Escape') close();
  }
  const lepas = addOverlay({ close });
  closeBtn.addEventListener('click', close);
  document.addEventListener('keydown', onKey);
  document.body.append(el);

  const setStatus = (text, busy = false) => {
    status.replaceChildren(...(busy ? [h('span', { class: 'scanner__busy' }, h('span', { class: 'spin' }), text)] : [text || '']));
  };

  setStatus('Membuka kamera…', true);
  const siap = mulaiKamera(video).then((s) => {
    if (tutup) {
      s.getTracks().forEach((t) => t.stop());
      return false;
    }
    stream = s;
    setStatus('');
    return true;
  }).catch((e) => {
    setStatus(`${e.message} Bisa juga pilih foto dari Galeri.`);
    shutter.disabled = true;
    return false;
  });

  /** Ambil potongan gambar dari kamera. */
  async function ambil() {
    if (!(await siap) || !video.videoWidth) throw new Error('Kamera belum siap');
    return potong(video, kotakVideo(video, frame));
  }

  return { el, video, panel, shutter, fileIn, count, setStatus, ambil, close, get tertutup() { return tutup; } };
}

// ---------- Kasir: kenali barang ----------

const kataMirip = (s) => (s >= AMBANG.yakin ? 'Sangat mirip' : s >= 0.75 ? 'Mirip' : 'Kurang mirip');

function thumbBarang(it) {
  const f = fotosBarang(it.id)[0];
  return f?.thumb ? h('img', { class: 'thumb', src: f.thumb, alt: '' }) : h('span', { class: 'thumb' }, icon('box', 26));
}

export function bukaScanner({ onPilih }) {
  const aiBisa = () => aiOnlineAktif() && navigator.onLine;
  const adaContoh = jumlahContoh() > 0;
  const cariBtn = h('button', { type: 'button', class: 'btn-link scanner__alt' }, icon('search', 20), 'Cari manual');
  const k = layarKamera({
    judul: 'Scan barang',
    petunjuk: 'Arahkan kemasan ke dalam kotak, lalu tekan tombol bulat.',
    kanan: cariBtn,
  });
  let sibuk = false;

  // Siapkan pengenal di latar (pertama kali perlu internet).
  let pengenalGagal = null;
  if (adaContoh) {
    if (!state.meta.pengenalSiap) k.setStatus('Menyiapkan pengenal gambar (sekali saja)…', true);
    siapkanPengenal().then(() => { if (!sibuk && !k.tertutup) k.setStatus(''); }).catch((e) => {
      pengenalGagal = e;
      if (!sibuk && !k.tertutup) k.setStatus(aiBisa() ? 'Pengenal di HP belum siap; foto akan dikirim ke AI online.' : e.message);
    });
  } else if (aiBisa()) {
    k.setStatus('Belum ada foto contoh barang. Foto akan dikenali AI online.');
  } else {
    tampilPanel(null, [], { pesan: 'Belum ada foto contoh barang, dan AI online belum diatur. Tambahkan foto contoh di Ubah data barang → pilih barang → Foto untuk scan kamera. Sementara ini, cari manual:', cari: true });
  }

  function pilih(it, cap = null, hasil = [], { otomatis = false } = {}) {
    k.close();
    // Belajar: foto ini disimpan sebagai contoh untuk barang yang benar, bila barang itu
    // belum dikenali dengan yakin (dan fotonya belum 5).
    const simpanContoh = (target) => {
      if (!cap?.emb || fotosBarang(target.id).length >= MAKS_FOTO_PER_BARANG) return;
      addFoto(target.id, { emb: cap.emb, thumb: cap.thumb, model: MODEL_ID }).then(() => scheduleSync()).catch((e) => console.warn(e));
    };
    if (!otomatis && (hasil.find((x) => x.item.id === it.id)?.skor ?? 0) < AMBANG.yakin) simpanContoh(it);
    const calon = hasil.filter((x) => x.item.id !== it.id && x.skor >= AMBANG.mirip).map((x) => x.item);
    onPilih(it, { dariScan: true, otomatis, calon, koreksi: simpanContoh });
  }

  function tampilPanel(cap, hasil, { pesan = '', ai = false, cari = false } = {}) {
    const p = k.panel;
    const daftar = h('div', { class: 'stack stack--sm' });
    const aiRow = h('div', { class: 'row t-sm t-muted', hidden: !ai }, h('span', { class: 'spin' }), 'Bertanya ke AI online…');
    const cariBox = h('div', { class: 'stack stack--sm', hidden: !cari });
    const calon = hasil.filter((x) => x.skor >= AMBANG.mirip);

    const kartu = (it, detail, top = false) => h('button', { type: 'button', class: `cand ${top ? 'is-top' : ''}`.trim(), onclick: () => pilih(it, cap, hasil) },
      thumbBarang(it),
      h('span', { class: 'cand__main' }, h('span', { class: 'cand__name' }, itemName(it)), h('span', { class: 'cand__detail' }, detail)));
    const render = (aiItems = []) => {
      const ids = new Set(aiItems.map((it) => it.id));
      const rows = [
        ...aiItems.map((it, i) => kartu(it, `Saran AI online · ${priceLabel(it)}`, i === 0)),
        ...calon.filter((x) => !ids.has(x.item.id)).map((x, i) => kartu(x.item, `${kataMirip(x.skor)} · ${priceLabel(x.item)}`, !aiItems.length && i === 0)),
      ];
      daftar.replaceChildren(...(rows.length ? rows : (pesan || ai ? [] : [empty('Tidak ada barang yang mirip. Foto ulang lebih dekat, atau cari manual.')])));
    };
    render();

    // Cari manual di dalam panel.
    const hasilCari = h('div', { class: 'card card--flush list results' });
    const sb = searchBox({
      placeholder: 'Ketik nama barang',
      label: 'Cari barang',
      onInput: (q) => {
        const list = q.trim() ? cariBarang(q).slice(0, 20) : [];
        hasilCari.replaceChildren(...list.map((it) => barisBarang(it, { onClick: (x) => pilih(x, cap, hasil) })));
        hasilCari.hidden = !list.length;
      },
    });
    hasilCari.hidden = true;
    cariBox.append(sb.el, hasilCari);

    const ulang = h('button', { type: 'button', class: 'btn btn-secondary btn--block' }, icon('camera', 22), 'Foto ulang');
    ulang.addEventListener('click', () => {
      p.hidden = true;
      k.shutter.disabled = false;
      k.setStatus('');
    });
    const manual = h('button', { type: 'button', class: 'btn-link', hidden: cari }, 'Bukan ini · cari manual');
    manual.addEventListener('click', () => {
      cariBox.hidden = false;
      manual.hidden = true;
      sb.focus();
    });
    p.replaceChildren(...[
      h('h3', { class: 'scanner__panel-title' }, calon.length || ai ? 'Pilih barang yang benar' : 'Barang belum dikenali'),
      pesan ? h('p', { class: 't-base' }, pesan) : null,
      daftar, aiRow, cariBox, manual, ulang].filter(Boolean));
    p.hidden = false;
    if (cari) setTimeout(() => sb.focus(), 50);
    return { render, aiRow };
  }

  async function kenali(capP) {
    if (sibuk) return;
    sibuk = true;
    k.shutter.disabled = true;
    k.setStatus('Mengenali barang…', true);
    try {
      const cap = await capP;
      let hasil = [];
      if (jumlahContoh() > 0 && !pengenalGagal) {
        try {
          const q1 = await sidik(cap.penuh);
          const q2 = await sidik(cap.ketat);
          cap.emb = kemas([q1, q2]);
          hasil = cocokkan([q1, q2], 3);
        } catch (e) {
          pengenalGagal = e;
        }
      }
      if (yakin(hasil)) {
        pilih(hasil[0].item, cap, hasil, { otomatis: true });
        return;
      }
      k.setStatus('');
      const pakaiAi = aiBisa();
      const pesan = pengenalGagal && !pakaiAi ? pengenalGagal.message : '';
      const ui = tampilPanel(cap, hasil, { ai: pakaiAi, pesan, cari: !hasil.length && !pakaiAi });
      if (pakaiAi) {
        try {
          const r = await kenaliOnline(cap.jpeg);
          const items = r.ids.map((id) => state.items.get(id)).filter((it) => it && !it.dihapus);
          ui.aiRow.hidden = !!items.length;
          if (items.length) ui.render(items.slice(0, 3));
          else ui.aiRow.replaceChildren(icon('alert', 18), r.terbaca ? `AI membaca "${r.terbaca}", tetapi barangnya tidak ada di daftar.` : 'AI online juga tidak mengenali barangnya.');
        } catch (e) {
          ui.aiRow.replaceChildren(icon('alert', 18), `AI online tidak bisa dipakai: ${e.message || e}`);
        }
      }
    } catch (e) {
      console.error(e);
      k.setStatus(`Gagal mengambil foto: ${e.message || e}`);
      k.shutter.disabled = false;
    } finally {
      sibuk = false;
    }
  }

  k.shutter.addEventListener('click', () => kenali(k.ambil()));
  k.fileIn.addEventListener('change', () => {
    const f = k.fileIn.files?.[0];
    k.fileIn.value = '';
    if (f) kenali(bacaFile(f));
  });
  cariBtn.addEventListener('click', () => tampilPanel(null, [], { cari: true }));
  return { close: k.close };
}

// ---------- Formulir barang: ambil foto contoh ----------

/** Hasil: daftar { emb, thumb, model } (boleh kosong bila dibatalkan). */
export function ambilFotoContoh({ nama = 'barang', sisa = MAKS_FOTO_PER_BARANG } = {}) {
  return new Promise((resolve) => {
    const hasil = [];
    const selesai = h('button', { type: 'button', class: 'btn-link scanner__alt' }, icon('check', 20), 'Selesai');
    const shots = h('div', { class: 'shots' });
    const k = layarKamera({
      judul: 'Foto contoh',
      petunjuk: `Foto ${nama} dari depan. Ambil 2–3 foto dari arah sedikit berbeda.`,
      kanan: selesai,
      onTutup: () => resolve(hasil),
    });
    k.el.querySelector('.scanner__foot').prepend(shots);
    const hitung = () => {
      k.count.textContent = `${hasil.length}/${sisa}`;
      k.shutter.disabled = hasil.length >= sisa;
      if (hasil.length >= sisa) k.setStatus('Sudah cukup. Tekan Selesai.');
    };
    hitung();
    if (!state.meta.pengenalSiap) k.setStatus('Menyiapkan pengenal gambar (sekali saja)…', true);
    siapkanPengenal().then(() => { if (!hasil.length) k.setStatus(''); }).catch((e) => k.setStatus(e.message));

    let sibuk = false;
    async function simpan(capP) {
      if (sibuk || hasil.length >= sisa) return;
      sibuk = true;
      k.shutter.disabled = true;
      k.setStatus('Menyimpan foto…', true);
      try {
        const cap = await capP;
        const v1 = await sidik(cap.penuh);
        const v2 = await sidik(cap.ketat);
        hasil.push({ emb: kemas([v1, v2]), thumb: cap.thumb, model: MODEL_ID });
        shots.append(h('img', { src: cap.thumb, alt: `Foto ${hasil.length}` }));
        k.setStatus(`Foto ${hasil.length} tersimpan.${hasil.length < 2 ? ' Ambil satu lagi dari arah lain.' : ''}`);
      } catch (e) {
        k.setStatus(e.message || String(e));
      } finally {
        sibuk = false;
        hitung();
      }
    }
    k.shutter.addEventListener('click', () => simpan(k.ambil()));
    k.fileIn.addEventListener('change', () => {
      const f = k.fileIn.files?.[0];
      k.fileIn.value = '';
      if (f) simpan(bacaFile(f));
    });
    selesai.addEventListener('click', () => k.close());
  });
}
