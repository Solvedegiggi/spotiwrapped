import type { SavedSessionMeta } from '../types/app';
import type { ProcessedData } from '../types/spotify';

const DB_NAME = 'spotiwrapped-db';
const DB_VERSION = 1;
const STORE_META = 'meta';
const STORE_SESSIONS = 'sessions';

interface StoredSessionPayload {
  id: string;
  data: ProcessedData;
}

function openDatabase(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_META)) {
          db.createObjectStore(STORE_META, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_SESSIONS)) {
          db.createObjectStore(STORE_SESSIONS, { keyPath: 'id' });
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function readAllMetaFromDb(db: IDBDatabase): Promise<SavedSessionMeta[]> {
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_META, 'readonly');
      const req = tx.objectStore(STORE_META).getAll();
      req.onsuccess = () => {
        const list = ((req.result as SavedSessionMeta[] | undefined) ?? []).toSorted(
          (a, b) => b.savedAt - a.savedAt
        );
        resolve(list);
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function listSavedSessions(): Promise<SavedSessionMeta[]> {
  const db = await openDatabase();
  if (!db) return [];

  try {
    return await readAllMetaFromDb(db);
  } finally {
    db.close();
  }
}

export async function saveSession(
  meta: Omit<SavedSessionMeta, 'id'>,
  data: ProcessedData
): Promise<SavedSessionMeta | null> {
  const db = await openDatabase();
  if (!db) return null;

  try {
    const existing = await readAllMetaFromDb(db);
    const matching = existing.find(
      (item) =>
        item.userName === meta.userName &&
        item.lastUpdateTs === meta.lastUpdateTs &&
        item.totalTracksListened === meta.totalTracksListened
    );

    const id =
      matching?.id ?? `session-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const fullMeta: SavedSessionMeta = { id, ...meta };

    const ok = await new Promise<boolean>((resolve) => {
      try {
        const tx = db.transaction([STORE_META, STORE_SESSIONS], 'readwrite');
        tx.objectStore(STORE_META).put(fullMeta);
        tx.objectStore(STORE_SESSIONS).put({ id, data } satisfies StoredSessionPayload);

        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
        tx.onabort = () => resolve(false);
      } catch {
        resolve(false);
      }
    });

    return ok ? fullMeta : null;
  } finally {
    db.close();
  }
}

export async function loadSessionById(id: string): Promise<{
  meta: SavedSessionMeta;
  data: ProcessedData;
  backfilled: boolean;
} | null> {
  const db = await openDatabase();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction([STORE_META, STORE_SESSIONS], 'readonly');
      const metaReq = tx.objectStore(STORE_META).get(id);
      const dataReq = tx.objectStore(STORE_SESSIONS).get(id);

      tx.oncomplete = () => {
        const meta = metaReq.result as SavedSessionMeta | undefined;
        const payload = dataReq.result as StoredSessionPayload | undefined;
        if (!meta || !payload?.data) {
          db.close();
          resolve(null);
          return;
        }

        if (!meta.lastUpdateTs && payload.data.global.lastUpdateTs) {
          const updatedMeta: SavedSessionMeta = {
            ...meta,
            lastUpdateTs: payload.data.global.lastUpdateTs,
          };
          try {
            const writeTx = db.transaction(STORE_META, 'readwrite');
            writeTx.objectStore(STORE_META).put(updatedMeta);
            writeTx.oncomplete = () => db.close();
            writeTx.onerror = () => db.close();
            resolve({ meta: updatedMeta, data: payload.data, backfilled: true });
          } catch {
            db.close();
            resolve({ meta: updatedMeta, data: payload.data, backfilled: true });
          }
          return;
        }

        db.close();
        resolve({ meta, data: payload.data, backfilled: false });
      };
      tx.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export async function renameSessionById(
  id: string,
  newUserName: string
): Promise<SavedSessionMeta | null> {
  const db = await openDatabase();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_META, 'readwrite');
      const store = tx.objectStore(STORE_META);
      const getReq = store.get(id);

      getReq.onsuccess = () => {
        const meta = getReq.result as SavedSessionMeta | undefined;
        if (!meta) {
          db.close();
          resolve(null);
          return;
        }
        const updated: SavedSessionMeta = {
          ...meta,
          userName: newUserName.trim(),
        };
        store.put(updated);
        tx.oncomplete = () => {
          db.close();
          resolve(updated);
        };
        tx.onerror = () => {
          db.close();
          resolve(null);
        };
      };

      getReq.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export async function deleteSessionById(id: string): Promise<void> {
  const db = await openDatabase();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction([STORE_META, STORE_SESSIONS], 'readwrite');
      tx.objectStore(STORE_META).delete(id);
      tx.objectStore(STORE_SESSIONS).delete(id);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}
