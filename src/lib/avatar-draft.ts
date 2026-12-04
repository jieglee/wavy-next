// Draft foto profil yang belum disimpan, di IndexedDB (bertahan setelah refresh, keluar-masuk halaman, dan login ulang).
// Satu draft per pelanggan (key = id pelanggan), jadi akun lain di browser yang sama tidak melihatnya.
// Foto permanen tetap avatar_url di backend; draft baru diunggah & menggantikannya saat pengguna menekan Simpan.

const DB_NAME = "wavy";
const STORE = "avatar-drafts";

export type AvatarDraft = {
  blob: Blob;
  name: string;
  type: string;
  /** URL Cloudinary bila draft ini sudah pernah diunggah tapi PATCH /me gagal: dipakai ulang, tidak unggah dua kali */
  uploadedUrl?: string;
  updatedAt: number;
};

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") return reject(new Error("IndexedDB tidak tersedia"));
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = fn(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req.result as T);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

const key = (customerId: number) => `customer:${customerId}`;

export const avatarDraft = {
  get: (customerId: number) => run<AvatarDraft | undefined>("readonly", (s) => s.get(key(customerId))),
  put: (customerId: number, draft: AvatarDraft) => run<IDBValidKey>("readwrite", (s) => s.put(draft, key(customerId))),
  remove: (customerId: number) => run<undefined>("readwrite", (s) => s.delete(key(customerId))),
};

/** Blob -> data URL untuk preview; tidak perlu URL.createObjectURL (yang hilang saat refresh & harus di-revoke). */
export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
