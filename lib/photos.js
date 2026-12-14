// Photos live in IndexedDB (not localStorage, which is too small for images).
const DB = "fuel_photos", ST = "photos";
const open = () =>
  new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(ST);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
const run = async (mode, fn) => {
  const db = await open();
  return new Promise((res, rej) => {
    const tx = db.transaction(ST, mode);
    const out = fn(tx.objectStore(ST));
    tx.oncomplete = () => res(out.result);
    tx.onerror = () => rej(tx.error);
  });
};
export const putPhoto = (id, blob) => run("readwrite", (s) => s.put(blob, id));
export const getPhoto = (id) => run("readonly", (s) => s.get(id)).catch(() => undefined);
export const deletePhoto = (id) => run("readwrite", (s) => s.delete(id));

export async function photoStats() {
  const db = await open();
  return new Promise((res) => {
    let count = 0, bytes = 0;
    const r = db.transaction(ST).objectStore(ST).openCursor();
    r.onsuccess = () => {
      const c = r.result;
      if (c) { count++; bytes += c.value.size || 0; c.continue(); } else res({ count, bytes });
    };
    r.onerror = () => res({ count, bytes });
  });
}

// Shrinks a photo to max 800px JPEG (roughly 50-120 KB) before saving.
export function resizePhoto(file) {
  return new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => {
      const s = Math.min(1, 800 / Math.max(im.width, im.height));
      const c = document.createElement("canvas");
      c.width = im.width * s;
      c.height = im.height * s;
      c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
      URL.revokeObjectURL(im.src);
      c.toBlob((b) => (b ? res(b) : rej()), "image/jpeg", 0.7);
    };
    im.onerror = rej;
    im.src = URL.createObjectURL(file);
  });
}

export async function sharePhoto(blob) {
  const file = new File([blob], "meal.jpg", { type: "image/jpeg" });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], text: "Estimate the calories and protein in this meal." }); } catch {}
  } else {
    alert("Sharing isn't supported on this device.");
  }
}
