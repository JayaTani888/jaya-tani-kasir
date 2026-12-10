// Komponen tampilan (DESIGN.md bagian 4). Hanya memakai kelas dari css/components.css.

import { fmtMoneyInput, parseMoney, parseNum, fmtNum, stokText } from './format.js';

let uid = 0;
export const nid = (p = 'f') => `${p}${++uid}`;
const PROPS = new Set(['value', 'checked', 'disabled', 'hidden', 'readOnly', 'open', 'selected']);

export function h(tag, props, ...children) {
  const el = document.createElement(tag);
  if (props) {
    for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (PROPS.has(k)) el[k] = v;
      else el.setAttribute(k, v === true ? '' : String(v));
    }
  }
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false || c === true) continue;
    el.append(c instanceof Node ? c : String(c));
  }
  return el;
}

// Ikon garis buatan sendiri: viewBox 24, ujung bulat (DESIGN.md bagian 4).
const ICONS = {
  back: '<path d="M15 6l-6 6 6 6"/>',
  chevRight: '<path d="M9 6l6 6-6 6"/>',
  chevDown: '<path d="M6 9l6 6 6-6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16v4z"/>',
  box: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/>',
  clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
  doc: '<path d="M7 3h7l4 4v14H7z"/><path d="M10 12h5M10 16h5"/>',
  sliders: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
  cash: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 10v4M18 10v4"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  printer: '<path d="M7 9V3h10v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  backspace: '<path d="M21 5H9l-6 7 6 7h12z"/><path d="M12 9l6 6M18 9l-6 6"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  share: '<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4"/>',
  alert: '<circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16.5v.5"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
  image: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-8 8"/>',
  spark: '<path d="M12 3l1.8 4.7 4.7 1.8-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M19 15l.8 2.2 2.2.8-2.2.8L19 21l-.8-2.2-2.2-.8 2.2-.8z"/>',
};

export function icon(name, size = 22, stroke = 2) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const attrs = {
    viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor',
    'stroke-width': stroke, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true',
  };
  Object.entries(attrs).forEach(([k, v]) => s.setAttribute(k, v));
  s.innerHTML = ICONS[name] || '';
  return s;
}

// ---------- Isian ----------

/**
 * Isian dengan label di atas dan petunjuk di bawah (DESIGN.md: .field).
 * mode: 'text' | 'money' ("Rp14.000", hanya angka) | 'decimal' (boleh koma).
 */
export function field({
  label, required = false, value = null, mode = 'text', type = 'text', placeholder = '', hint = '',
  inputmode, readonly = false, maxlength, list, className = '', inputClass = '', autocomplete = 'off',
} = {}) {
  const id = nid();
  const input = h('input', {
    id, type, placeholder, autocomplete, spellcheck: 'false', readOnly: readonly, maxlength, list,
    class: `field__input ${inputClass}`.trim(),
    inputmode: inputmode || (mode === 'money' ? 'numeric' : mode === 'decimal' ? 'decimal' : null),
    enterkeyhint: 'done',
  });
  const labelText = h('span', null, label);
  const lab = h('label', { class: 'field__label', for: id }, labelText, required ? h('span', { class: 'field__req' }, ' *') : null);
  const hintEl = h('span', { class: 'field__hint', hidden: !hint }, hint);
  const err = h('span', { class: 'field__error', role: 'alert', hidden: true });
  const el = h('div', { class: `field ${className}`.trim() }, label ? lab : null, input, err, hintEl);
  if (mode === 'money') {
    input.addEventListener('input', () => {
      const pos = input.selectionStart ?? input.value.length;
      const digitsBefore = input.value.slice(0, pos).replace(/\D/g, '').length;
      const f = fmtMoneyInput(input.value);
      input.value = f;
      let i = 0;
      let seen = 0;
      while (i < f.length && seen < digitsBefore) {
        if (/\d/.test(f[i])) seen++;
        i++;
      }
      if (digitsBefore === 0) i = f.length;
      try { input.setSelectionRange(i, i); } catch { /* tipe input tertentu */ }
    });
  }
  const api = {
    el,
    input,
    get raw() { return input.value.trim(); },
    get value() {
      const r = input.value.trim();
      return mode === 'money' ? parseMoney(r) : mode === 'decimal' ? parseNum(r) : r;
    },
    set value(v) {
      if (v == null || v === '' || (typeof v === 'number' && !isFinite(v))) input.value = '';
      else if (mode === 'money') input.value = fmtMoneyInput(String(Math.round(Number(v))));
      else if (mode === 'decimal') input.value = fmtNum(Number(v));
      else input.value = String(v);
    },
    setLabel(t) { labelText.textContent = t; },
    setHint(t) { hintEl.textContent = t || ''; hintEl.hidden = !t; },
    setError(msg) {
      el.classList.toggle('is-invalid', !!msg);
      err.hidden = !msg;
      err.textContent = msg || '';
    },
    focus() { input.focus(); },
  };
  input.addEventListener('input', () => api.setError(null));
  api.value = value;
  return api;
}

/** Pilihan dari daftar (select bawaan HP). options: [{ value, label }]. */
export function selectField({ label, options = [], value = '', onChange, required = false, hint = '' } = {}) {
  const id = nid();
  const sel = h('select', { id, class: 'field__input' });
  const lab = h('label', { class: 'field__label', for: id }, label, required ? h('span', { class: 'field__req' }, ' *') : null);
  const err = h('span', { class: 'field__error', role: 'alert', hidden: true });
  const hintEl = h('span', { class: 'field__hint', hidden: !hint }, hint);
  const el = h('div', { class: 'field' }, lab, sel, err, hintEl);
  const setOptions = (opts, v) => {
    sel.replaceChildren(...opts.map((o) => h('option', { value: o.value, selected: o.value === v }, o.label)));
    sel.value = v;
  };
  setOptions(options, value);
  sel.addEventListener('change', () => {
    el.classList.remove('is-invalid');
    err.hidden = true;
    onChange?.(sel.value);
  });
  return {
    el,
    select: sel,
    get value() { return sel.value; },
    set value(v) { sel.value = v; },
    setOptions,
    setError(msg) {
      el.classList.toggle('is-invalid', !!msg);
      err.hidden = !msg;
      err.textContent = msg || '';
    },
    focus() { sel.focus(); },
  };
}

// ---------- Pilihan ----------

/** Pilihan salah satu dalam bingkai hijau (DESIGN.md: .segmented). */
export function segmented({ options, value, onChange, label = 'Pilihan' }) {
  let current = value;
  const btns = options.map((o) =>
    h('button', { type: 'button', class: 'segmented__opt', 'aria-pressed': 'false', onclick: () => pick(o.value, true) }, o.label));
  const el = h('div', { class: 'segmented', role: 'group', 'aria-label': label }, btns);
  function pick(v, user) {
    current = v;
    options.forEach((o, i) => {
      const on = o.value === v;
      btns[i].classList.toggle('is-on', on);
      btns[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if (user) onChange?.(v);
  }
  pick(value, false);
  return { el, get value() { return current; }, set value(v) { pick(v, false); } };
}

/**
 * Pilihan tombol terpisah (DESIGN.md: .choice-grid).
 * options: [{ value, label, tone?: 'bon' }]. extra: elemen tambahan di akhir grid.
 */
export function choiceGrid({ options, value, onChange, cols = 3, soft = false, label = 'Pilihan', extra = null }) {
  let current = value;
  let opts = options;
  const el = h('div', { class: `choice-grid ${cols === 2 ? 'choice-grid--2' : ''} ${soft ? 'choice-grid--soft' : ''}`.trim(), role: 'group', 'aria-label': label });
  let btns = [];
  function render() {
    btns = opts.map((o) =>
      h('button', {
        type: 'button',
        class: `choice-grid__opt ${o.tone === 'bon' ? 'choice-grid__opt--bon' : ''}`.trim(),
        'aria-pressed': 'false',
        onclick: () => pick(o.value, true),
      }, o.label));
    el.replaceChildren(...btns, ...(extra ? [extra] : []));
    pick(current, false);
  }
  function pick(v, user) {
    current = v;
    opts.forEach((o, i) => {
      const on = o.value === v;
      btns[i].classList.toggle('is-on', on);
      btns[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if (user) onChange?.(v);
  }
  render();
  return {
    el,
    get value() { return current; },
    set value(v) { pick(v, false); },
    setOptions(next, v = current) { opts = next; current = v; render(); },
  };
}

/** Chip pilihan (DESIGN.md: .chip-choice). solid: aktif berwarna hijau penuh. */
export function chipChoice({ options, value, onChange, solid = false, label = 'Pilihan' }) {
  let current = value;
  const btns = options.map((o) =>
    h('button', { type: 'button', class: `chip-choice ${solid ? 'chip-choice--solid' : ''}`.trim(), 'aria-pressed': 'false', onclick: () => pick(o.value, true) }, o.label));
  const el = h('div', { class: 'chips', role: 'group', 'aria-label': label }, btns);
  function pick(v, user) {
    current = v;
    options.forEach((o, i) => {
      const on = o.value === v;
      btns[i].classList.toggle('is-on', on);
      btns[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if (user) onChange?.(v);
  }
  pick(value, false);
  return { el, buttons: btns, get value() { return current; }, set value(v) { pick(v, false); } };
}

/** Stepper − angka + (DESIGN.md: .stepper). Angkanya bisa juga diketik. */
export function stepper({ value = 1, unit = '', step = 1, min = 0, onChange, wide = false, label = 'Jumlah' }) {
  const input = h('input', { class: 'stepper__input', type: 'text', inputmode: 'decimal', 'aria-label': label, enterkeyhint: 'done' });
  const unitEl = h('span', { class: 'stepper__unit' }, unit);
  const minus = h('button', { type: 'button', class: 'stepper__btn', 'aria-label': 'Kurangi' }, '−');
  const plus = h('button', { type: 'button', class: 'stepper__btn', 'aria-label': 'Tambah jumlah' }, '+');
  const el = h('div', { class: `stepper ${wide ? 'stepper--wide' : ''}`.trim() }, minus, h('label', { class: 'stepper__val' }, input, unitEl), plus);
  let v = value;
  const show = () => { input.value = Number.isFinite(v) ? fmtNum(v) : ''; };
  const set = (n, user) => {
    v = Math.max(min, Math.round(n * 1000) / 1000);
    show();
    if (user) onChange?.(v);
  };
  minus.addEventListener('click', () => set((Number.isFinite(v) ? v : 0) - step, true));
  plus.addEventListener('click', () => set((Number.isFinite(v) ? v : 0) + step, true));
  input.addEventListener('focus', () => setTimeout(() => input.select(), 0));
  input.addEventListener('input', () => {
    const n = parseNum(input.value);
    v = Number.isFinite(n) ? n : NaN;
    onChange?.(v);
  });
  input.addEventListener('blur', () => { if (Number.isFinite(v)) show(); });
  set(value, false);
  return {
    el,
    input,
    get value() { return v; },
    set value(n) { set(n, false); },
    setUnit(u) { unitEl.textContent = u; },
    focus() { input.focus(); },
  };
}

/** Kolom cari dengan kaca pembesar; tombol kamera di kanan bila onCamera diberikan. */
export function searchBox({ placeholder = 'Cari', label = 'Cari', onInput, onEnter, onCamera, cameraLabel = 'Kenali barang dengan kamera' } = {}) {
  const input = h('input', { class: 'search__input', type: 'search', placeholder, 'aria-label': label, autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'search' });
  const clear = h('button', { type: 'button', class: 'search__clear', 'aria-label': 'Hapus ketikan', hidden: true }, icon('x', 20, 2.5));
  const cam = onCamera ? h('button', { type: 'button', class: 'search__btn', 'aria-label': cameraLabel, onclick: onCamera }, icon('camera', 24)) : null;
  const el = h('div', { class: 'search' }, icon('search', 22), input, clear, cam);
  const update = () => { clear.hidden = !input.value; };
  input.addEventListener('input', () => { update(); onInput?.(input.value); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      onEnter?.(input.value);
    }
  });
  clear.addEventListener('click', () => {
    input.value = '';
    update();
    onInput?.('');
    input.focus();
  });
  return {
    el,
    input,
    get value() { return input.value; },
    set value(t) { input.value = t; update(); },
    clear() { input.value = ''; update(); },
    focus() { input.focus(); },
  };
}

// ---------- Tampilan kecil ----------

export function chipStatus({ text, tone = 'ok', iconName = null, compact = false, busy = false, href = null, onClick = null, title = '' }) {
  const tag = href ? 'a' : onClick ? 'button' : 'span';
  return h(tag, {
    class: `chip-status chip-status--${tone} ${compact ? 'chip-status--compact' : ''} ${busy ? 'chip-status--busy' : ''}`.replace(/\s+/g, ' ').trim(),
    href, type: tag === 'button' ? 'button' : null, onclick: onClick, title: title || null,
  }, iconName ? icon(iconName, 16, 2.2) : h('span', { class: 'chip-status__dot' }), text);
}

export function badge(text, tone = 'ok') {
  return h('span', { class: `badge badge--${tone}` }, text);
}

export function summary({ label, value, bon = false, lg = false, sub = null }) {
  return h('div', { class: `summary ${bon ? 'summary--bon' : ''} ${lg ? 'summary--lg' : ''}`.replace(/\s+/g, ' ').trim() },
    h('span', { class: 'summary__label' }, label), h('span', { class: 'summary__value' }, value), sub);
}

export function empty(text) {
  return h('p', { class: 'empty' }, text);
}

export function note(text, tone = 'bon', iconName = 'alert') {
  return h('div', { class: `note ${tone === 'ok' ? 'note--ok' : tone === 'danger' ? 'note--danger' : ''}`.trim() }, icon(iconName, 20), h('span', null, text));
}

/** Baris menu beranda/pengaturan (DESIGN.md: .menu-row). */
export function menuRow({ href = null, onClick = null, iconName, tone = '', label, sub = null, right = null }) {
  const tag = href ? 'a' : 'button';
  return h(tag, { class: 'menu-row', href, type: tag === 'button' ? 'button' : null, onclick: onClick },
    h('span', { class: `menu-row__icon ${tone ? `menu-row__icon--${tone}` : ''}`.trim() }, icon(iconName, 22)),
    h('span', { class: 'menu-row__text' }, h('span', { class: 'menu-row__label' }, label), sub ? h('span', { class: 'menu-row__sub' }, sub) : null),
    right,
    right ? null : h('span', { class: 'menu-row__chev' }, icon('chevRight', 22)));
}

/** Teks stok "6 karung · 14 kg" (tanpa huruf miring). */
export function stokNode(it, base) {
  return h('span', { class: 'stok' }, stokText(it, base));
}

// ---------- Keypad ----------

/** Keypad angka (DESIGN.md: .keypad). keys: daftar label; '' = kosong, '⌫' = hapus. */
export function keypad({ keys, onKey, pin = false }) {
  return h('div', { class: `keypad ${pin ? 'keypad--pin' : ''}`.trim() },
    keys.map((k) => {
      if (k === '') return h('span', { class: 'keypad__key keypad__key--blank', 'aria-hidden': 'true' });
      const del = k === '⌫';
      return h('button', {
        type: 'button',
        class: 'keypad__key',
        'aria-label': del ? 'Hapus satu angka' : `Angka ${k}`,
        onclick: () => onKey(k),
      }, del ? icon('backspace', 28) : k);
    }));
}

// ---------- Sheet (jendela dari bawah) ----------

// Semua lapisan di atas layar (sheet, kamera scan). Ditutup saat pindah layar.
const sheets = new Set();
export function addOverlay(api) {
  sheets.add(api);
  return () => sheets.delete(api);
}

/**
 * Jendela yang muncul dari bawah (DESIGN.md: .sheet).
 * actions: [{ label, class, onClick, value }]; onClick boleh mengembalikan false agar sheet tetap terbuka.
 */
export function sheet({ title, sub = null, body = null, actions = [], onClose, dismissible = true, label = null }) {
  const prev = document.activeElement;
  const closeBtn = h('button', { type: 'button', class: 'btn-icon', 'aria-label': 'Tutup' }, icon('x', 20, 2.5));
  const box = h('section', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': label || title });
  const back = h('div', { class: 'sheet-back' }, box);
  let closed = false;
  function close(result) {
    if (closed) return;
    closed = true;
    back.remove();
    sheets.delete(api);
    document.removeEventListener('keydown', onKey);
    if (prev && document.contains(prev) && prev.focus) {
      try { prev.focus({ preventScroll: true }); } catch { /* abaikan */ }
    }
    onClose?.(result);
  }
  function onKey(e) {
    if (e.key === 'Escape' && dismissible) close(undefined);
  }
  const btns = actions.map((a) => {
    const b = h('button', { type: 'button', class: `btn ${a.class || 'btn-secondary'}`.trim() }, a.label);
    b.addEventListener('click', async () => {
      if (b.disabled) return;
      b.disabled = true;
      let r;
      try {
        r = a.onClick ? await a.onClick() : undefined;
      } finally {
        b.disabled = false;
      }
      if (r !== false) close(a.value);
    });
    return b;
  });
  closeBtn.addEventListener('click', () => close(undefined));
  box.append(...[
    h('div', { class: 'sheet__head' },
      h('div', { class: 'sheet__titles' }, h('h2', { class: 'sheet__title' }, title), sub ? h('p', { class: 'sheet__sub' }, sub) : null),
      dismissible ? closeBtn : null),
    body,
    btns.length ? h('div', { class: `sheet__actions ${btns.length === 2 ? 'sheet__actions--pair' : ''}`.trim() }, btns) : null,
  ].filter(Boolean));
  if (dismissible) back.addEventListener('click', (e) => { if (e.target === back) close(undefined); });
  document.addEventListener('keydown', onKey);
  document.body.append(back);
  const api = { el: box, close, buttons: btns, setTitle: (t) => { box.querySelector('.sheet__title').textContent = t; } };
  sheets.add(api);
  setTimeout(() => {
    const first = box.querySelector('input:not([readonly]), select');
    if (first && window.matchMedia('(pointer: fine)').matches) first.focus();
  }, 60);
  return api;
}

export function confirmSheet(message, { title = 'Yakin?', okText = 'Ya', okClass = 'btn-primary', cancelText = 'Batal' } = {}) {
  return new Promise((resolve) => {
    sheet({
      title,
      body: typeof message === 'string' ? h('p', { class: 'sheet__msg' }, message) : message,
      actions: [
        { label: cancelText, class: 'btn-secondary', value: false },
        { label: okText, class: okClass, value: true },
      ],
      onClose: (v) => resolve(!!v),
    });
  });
}

export function closeAllSheets() {
  [...sheets].forEach((s) => {
    try { s.close(); } catch (e) { console.error(e); }
  });
  sheets.clear();
  document.querySelectorAll('.sheet-back').forEach((m) => m.remove());
}

// ---------- Pemberitahuan ----------

/** Pemberitahuan singkat di bawah. ms = 0: tetap tampil sampai ditutup kode (t.remove()). */
export function toast(msg, type = 'info', ms = 2800) {
  const root = document.getElementById('toast-root');
  if (!root) return null;
  const t = h('div', { class: `toast ${type === 'ok' ? 'toast--ok' : type === 'err' ? 'toast--err' : ''}`.trim(), role: type === 'err' ? 'alert' : 'status' },
    typeof msg === 'string' ? h('span', { class: 'toast__text' }, msg) : msg);
  root.append(t);
  while (root.children.length > 3) root.firstChild.remove();
  if (ms > 0) {
    setTimeout(() => {
      t.classList.add('is-out');
      setTimeout(() => t.remove(), 300);
    }, ms);
  }
  return t;
}

// ---------- Bilah bawah ----------

/** Catat tinggi bilah bawah agar isi halaman dan pemberitahuan tidak tertutup. */
export function trackBar(el) {
  const root = document.documentElement;
  const upd = () => {
    const fixed = getComputedStyle(el).position === 'fixed';
    root.style.setProperty('--bar-h', fixed && el.isConnected ? `${el.offsetHeight}px` : '0px');
  };
  const ro = new ResizeObserver(upd);
  ro.observe(el);
  window.addEventListener('resize', upd);
  setTimeout(upd, 0);
  return () => {
    ro.disconnect();
    window.removeEventListener('resize', upd);
    root.style.setProperty('--bar-h', '0px');
  };
}

// ---------- Ukuran tulisan (per HP) ----------

/** 'normal' | 'besar' | 'sangat-besar' (DESIGN.md bagian 3.2; tokens.css data-ukuran). */
export function getUkuran() {
  try {
    const v = localStorage.getItem('jt-ukuran') || localStorage.getItem('jt-zoom') || 'normal';
    return v === 'sangat' ? 'sangat-besar' : ['besar', 'sangat-besar'].includes(v) ? v : 'normal';
  } catch {
    return 'normal';
  }
}
export function applyUkuran(v) {
  const u = ['besar', 'sangat-besar'].includes(v) ? v : 'normal';
  if (u === 'normal') delete document.documentElement.dataset.ukuran;
  else document.documentElement.dataset.ukuran = u;
  try { localStorage.setItem('jt-ukuran', u); } catch { /* abaikan */ }
}
