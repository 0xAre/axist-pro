/**
 * Music Library — penyimpanan file musik OFFLINE di IndexedDB browser.
 * File audio (blob) + metadata disimpan per-device; tidak ikut sync cloud
 * (itulah arti "offline" — musik tetap bisa diputar tanpa internet).
 */

export interface LocalTrack {
    id: string;
    title: string;
    size: number;
    mimeType: string;
    addedAt: string; // ISO
}

interface TrackRecord extends LocalTrack {
    blob: Blob;
}

const DB_NAME = 'axist-music';
const DB_VERSION = 1;
const STORE = 'tracks';

const openDB = (): Promise<IDBDatabase> =>
    new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = () => {
            if (!req.result.objectStoreNames.contains(STORE)) {
                req.result.createObjectStore(STORE, { keyPath: 'id' });
            }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    });

const tx = async (mode: IDBTransactionMode): Promise<IDBObjectStore> => {
    const db = await openDB();
    return db.transaction(STORE, mode).objectStore(STORE);
};

/** Simpan file audio; return metadata track. */
export const saveTrack = async (file: File): Promise<LocalTrack> => {
    const track: TrackRecord = {
        id: `trk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
        title: file.name.replace(/\.[^.]+$/, ''),
        size: file.size,
        mimeType: file.type || 'audio/mpeg',
        addedAt: new Date().toISOString(),
        blob: file,
    };
    const store = await tx('readwrite');
    await new Promise<void>((resolve, reject) => {
        const req = store.add(track);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
    });
    const { blob: _omit, ...meta } = track;
    return meta;
};

/** Daftar semua track (metadata saja, tanpa blob — hemat memori). */
export const listTracks = async (): Promise<LocalTrack[]> => {
    const store = await tx('readonly');
    return new Promise((resolve, reject) => {
        const results: LocalTrack[] = [];
        const req = store.openCursor();
        req.onsuccess = () => {
            const cursor = req.result;
            if (cursor) {
                const { blob: _omit, ...meta } = cursor.value as TrackRecord;
                results.push(meta);
                cursor.continue();
            } else {
                results.sort((a, b) => b.addedAt.localeCompare(a.addedAt));
                resolve(results);
            }
        };
        req.onerror = () => reject(req.error);
    });
};

/** Ambil blob audio untuk diputar; return null jika tidak ditemukan. */
export const getTrackBlob = async (id: string): Promise<Blob | null> => {
    const store = await tx('readonly');
    return new Promise((resolve, reject) => {
        const req = store.get(id);
        req.onsuccess = () => resolve(req.result ? (req.result as TrackRecord).blob : null);
        req.onerror = () => reject(req.error);
    });
};

export const deleteTrack = async (id: string): Promise<void> => {
    const store = await tx('readwrite');
    return new Promise((resolve, reject) => {
        const req = store.delete(id);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
    });
};

/** Total ukuran semua track tersimpan (untuk indikator pemakaian). */
export const getTotalSize = async (): Promise<number> => {
    const tracks = await listTracks();
    return tracks.reduce((sum, t) => sum + t.size, 0);
};
