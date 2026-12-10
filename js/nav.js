// Riwayat pindah layar di dalam aplikasi, agar tombol kembali bekerja seperti tombol "back" HP.

const stack = [];

/** Dipanggil setiap kali layar berganti. */
export function catatLayar(hash) {
  if (stack.length > 1 && stack[stack.length - 2] === hash) stack.pop();
  else if (stack[stack.length - 1] !== hash) stack.push(hash);
  if (stack.length > 30) stack.splice(0, stack.length - 30);
}

/** Kembali ke layar tujuan: pakai "back" bila layar itu tepat sebelumnya, selain itu pindah biasa. */
export function kembaliKe(target = '#/') {
  if (stack.length > 1 && stack[stack.length - 2] === target) history.back();
  else location.hash = target;
}
