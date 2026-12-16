/**
 * Progress photos, kept on this device only (IndexedDB) because they are too big for localStorage
 * and for the free database. Web-only, like the rest of the PWA's file handling.
 */
export type ProgressPhoto = { id: string; owner: string; date: string; blob: Blob };

const DB = 'repwise-photos', STORE = 'photos', MAX_SIDE = 1280;

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' }).createIndex('owner', 'owner');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const req = fn(db.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/** Newest first. */
export async function listPhotos(owner: string): Promise<ProgressPhoto[]> {
  const all = await run<ProgressPhoto[]>('readonly', (s) => s.index('owner').getAll(owner));
  return all.sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
}

export const savePhoto = (photo: ProgressPhoto) => run('readwrite', (s) => s.put(photo));
export const deletePhoto = (id: string) => run('readwrite', (s) => s.delete(id));

/** Shrinks a picked image to at most 1280px on its long side as a JPEG (about 150 KB). */
export async function shrinkImage(file: Blob): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not read that image.'))), 'image/jpeg', 0.82));
  } finally {
    URL.revokeObjectURL(url);
  }
}
