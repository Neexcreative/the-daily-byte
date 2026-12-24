// Pasta do computador onde o roteiro.md é salvo (File System Access API: Chrome e Edge no desktop).
// A pasta escolhida fica no IndexedDB do navegador; a permissão de escrita é pedida no clique.

type Perm = { mode: "readwrite" };
export type Folder = FileSystemDirectoryHandle & {
  queryPermission(p: Perm): Promise<PermissionState>;
  requestPermission(p: Perm): Promise<PermissionState>;
};
type Picker = (opts?: { id?: string; mode?: "readwrite" }) => Promise<Folder>;

const DB = "tdb";
const STORE = "handles";
const KEY = "roteiro-dir";

export const canPickFolder = () => typeof window !== "undefined" && "showDirectoryPicker" in window;

function db(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const d = await db();
  return new Promise((resolve, reject) => {
    const req = run(d.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => resolve(req.result as T);
    req.onerror = () => reject(req.error);
  });
}

export async function savedFolder(): Promise<Folder | undefined> {
  try {
    return await tx<Folder | undefined>("readonly", (s) => s.get(KEY));
  } catch {
    return undefined;
  }
}

/** Abre o seletor de pasta e lembra a escolha. Precisa vir de um clique. */
export async function pickFolder(): Promise<Folder> {
  const dir = await (window as unknown as { showDirectoryPicker: Picker }).showDirectoryPicker({
    id: "tdb-agentes",
    mode: "readwrite",
  });
  await tx("readwrite", (s) => s.put(dir, KEY)).catch(() => {});
  return dir;
}

/** Confirma a permissão de escrita. Se o navegador precisar perguntar, tem que ser logo no clique. */
export async function allowWrite(dir: Folder): Promise<boolean> {
  const p: Perm = { mode: "readwrite" };
  if ((await dir.queryPermission(p)) === "granted") return true;
  return (await dir.requestPermission(p)) === "granted";
}

export async function writeText(dir: Folder, name: string, text: string): Promise<void> {
  const file = await dir.getFileHandle(name, { create: true });
  const w = await file.createWritable();
  await w.write(text);
  await w.close();
}
