/** アプリを上から入れ直した後に、端末の中の記録（IndexedDB）が残るかを確かめる。 */
const DB_NAME = "trial-records";
const STORE = "records";
const BATCH = 1_000;

function request<T>(target: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    target.onsuccess = () => resolve(target.result);
    target.onerror = () => reject(target.error);
  });
}

async function withDb<T>(run: (db: IDBDatabase) => Promise<T>): Promise<T> {
  const opening = indexedDB.open(DB_NAME, 1);
  opening.onupgradeneeded = () =>
    opening.result.createObjectStore(STORE, { autoIncrement: true });
  const db = await request(opening);
  try {
    return await run(db);
  } finally {
    db.close();
  }
}

export async function writeRecords(): Promise<string> {
  const at = Date.now();
  await withDb(
    (db) =>
      new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE, "readwrite");
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
        const store = tx.objectStore(STORE);
        for (let index = 0; index < BATCH; index += 1) store.add({ at, index });
      }),
  );
  return `${BATCH} 件を書きました。${await showRecords()}`;
}

export async function showRecords(): Promise<string> {
  return withDb(async (db) => {
    const store = db.transaction(STORE).objectStore(STORE);
    const [count, first] = await Promise.all([
      request(store.count()),
      request<IDBCursorWithValue | null>(store.openCursor()),
    ]);
    if (!first) return "端末の中の記録: なし";
    const { at } = first.value as { at: number };
    return `端末の中の記録: ${count} 件（最初に書いた時刻 ${new Date(at).toLocaleString("ja-JP")}）`;
  });
}
