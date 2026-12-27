import type { CustomMusicSlot } from "@/design/CustomMusicSlot";

const DATABASE = "aegis-custom-music";
const STORE = "files";

type RunParams<Result> = { mode: IDBTransactionMode; operation: (store: IDBObjectStore) => IDBRequest<Result> };

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function runOperation<Result>({ mode, operation }: RunParams<Result>): Promise<Result> {
  const database = await openDatabase();
  try {
    return await new Promise<Result>((resolve, reject) => {
      const transaction = database.transaction(STORE, mode);
      const request = operation(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

class CustomMusicStore {
  private lastWrite: Promise<unknown> = Promise.resolve();

  async load(slot: CustomMusicSlot): Promise<File | undefined> {
    const stored = await runOperation<unknown>({ mode: "readonly", operation: (store) => store.get(slot) });
    return stored instanceof File ? stored : undefined;
  }

  save(slot: CustomMusicSlot, file: File): void {
    this.enqueueWrite((store) => store.put(file, slot));
  }

  remove(slot: CustomMusicSlot): void {
    this.enqueueWrite((store) => store.delete(slot));
  }

  private enqueueWrite<Result>(operation: RunParams<Result>["operation"]): void {
    this.lastWrite = this.lastWrite.then(() => runOperation({ mode: "readwrite", operation })).catch(() => undefined);
  }
}

export const customMusicStore = new CustomMusicStore();
