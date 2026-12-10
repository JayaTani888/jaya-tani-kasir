// Penyimpanan lokal di perangkat (IndexedDB). Data tetap ada walau internet/listrik mati.
// Versi 2 (aplikasi 2.0.0): tambah tempat 'fotos' untuk sidik gambar barang (scan kamera).

// Salinan uji (alamat berisi "-uji/", mis. https://akun.github.io/jaya-tani-kasir-uji/) memakai
// penyimpanan sendiri. Semua repo GitHub Pages di satu akun berbagi penyimpanan browser, jadi tanpa
// ini aplikasi uji akan bercampur dengan aplikasi toko di HP yang sama.
export const MODE_UJI = /-uji\//.test(location.pathname);
export const DB_NAME = MODE_UJI ? 'jaya-tani-kasir-uji' : 'jaya-tani-kasir';
const DB_VERSION = 2;
let dbPromise = null;

export function openDB() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('items')) db.createObjectStore('items', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('outbox')) db.createObjectStore('outbox', { keyPath: 'seq', autoIncrement: true });
        if (!db.objectStoreNames.contains('transactions')) {
          const t = db.createObjectStore('transactions', { keyPath: 'id' });
          t.createIndex('tanggal', 'tanggal');
        }
        if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', { keyPath: 'key' });
        if (!db.objectStoreNames.contains('fotos')) {
          const f = db.createObjectStore('fotos', { keyPath: 'id' });
          f.createIndex('itemId', 'itemId');
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        // Bila versi baru dibuka di tab lain, tutup koneksi lama agar tidak menghalangi.
        db.onversionchange = () => db.close();
        resolve(db);
      };
      req.onerror = () => reject(req.error);
      req.onblocked = () => reject(new Error('Tutup tab lain aplikasi ini lalu muat ulang.'));
    });
  }
  return dbPromise;
}

const wrap = (r) =>
  new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });

export async function getAll(store) {
  const db = await openDB();
  return wrap(db.transaction(store).objectStore(store).getAll());
}

export async function get(store, key) {
  const db = await openDB();
  return wrap(db.transaction(store).objectStore(store).get(key));
}

export async function getAllByIndex(store, index, key) {
  const db = await openDB();
  return wrap(db.transaction(store).objectStore(store).index(index).getAll(key));
}

/**
 * Tulis ke beberapa store dalam satu transaksi (semua berhasil atau semua batal).
 * fn menerima { put, add, del, store }.
 */
export async function tx(stores, fn) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const t = db.transaction(stores, 'readwrite');
    const api = {
      put: (s, v) => t.objectStore(s).put(v),
      add: (s, v) => t.objectStore(s).add(v),
      del: (s, k) => t.objectStore(s).delete(k),
      store: (s) => t.objectStore(s),
    };
    try {
      fn(api);
    } catch (e) {
      try { t.abort(); } catch { /* sudah selesai */ }
      reject(e);
      return;
    }
    t.oncomplete = () => resolve();
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error || new Error('Penyimpanan dibatalkan'));
  });
}
