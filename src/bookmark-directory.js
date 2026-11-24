import { bookmarkEntries } from './bookmark-source.js';

const DB_NAME = 'margin-bookmark-directory';
const STORE = 'handles';

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('Bookmark directory database is blocked.'));
  });
}

async function handleTransaction(mode, action) {
  const db = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const request = action(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(request.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('Bookmark directory transaction aborted.'));
    });
  } finally {
    db.close();
  }
}

export function loadDirectory() {
  return handleTransaction('readonly', (store) => store.get('directory'));
}

export function rememberDirectory(handle) {
  return handleTransaction('readwrite', (store) => store.put(handle, 'directory'));
}

export async function bookmarkFileName(heading) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(heading));
  const hash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
  const label = Array.from(heading.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').replace(/[. ]+$/g, '').trim()).slice(0, 60).join('') || 'bookmarks';
  return `${label}-${hash}.txt`;
}

export async function readBookmarks(directory, heading) {
  let handle;
  try {
    handle = await directory.getFileHandle(await bookmarkFileName(heading));
  } catch (error) {
    if (error.name === 'NotFoundError') return null;
    throw error;
  }
  const text = await (await handle.getFile()).text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('Bookmark file is not valid JSON.');
  }
  if (data.version !== 1 || data.heading !== heading || !Array.isArray(data.bookmarks) ||
      !data.bookmarks.every((entry) => entry && typeof entry.front === 'string' && typeof entry.back === 'string' && Number.isInteger(entry.occurrence) && entry.occurrence >= 0)) {
    throw new Error('Bookmark file is invalid or belongs to a different heading.');
  }
  return data.bookmarks;
}

export async function saveBookmarks(directory, heading, cards, bookmarks, previousEntries) {
  const allCurrent = bookmarkEntries(cards, cards.map((card) => card.id));
  const key = (entry) => JSON.stringify([entry.front, entry.back, entry.occurrence]);
  const currentKeys = new Set(allCurrent.map(key));
  const unmatched = previousEntries.filter((entry) => !currentKeys.has(key(entry)));
  const entries = [...unmatched, ...bookmarkEntries(cards, bookmarks)];
  const handle = await directory.getFileHandle(await bookmarkFileName(heading), { create: true });
  const writer = await handle.createWritable();
  try {
    await writer.write(`${JSON.stringify({ version: 1, heading, bookmarks: entries }, null, 2)}\n`);
    await writer.close();
  } catch (error) {
    try { await writer.abort(); } catch { /* The stream may already be closed. */ }
    throw error;
  }
  return entries;
}
