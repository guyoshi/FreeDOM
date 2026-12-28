/** Direct project-file link (File System Access): the file is the source of truth.
 * The browser autosave remains a cache/backup. Handles persist in IndexedDB so
 * reopening the Studio reconnects to the same file (permission may be asked). */
export type ProjectFileStatus = 'unlinked' | 'linked' | 'saving' | 'needs-permission' | 'conflict' | 'error' | 'unsupported';
export type ProjectFileState = {status: ProjectFileStatus; name?: string; at?: number; message?: string};
type Handle = any;

let handle: Handle = null;
let state: ProjectFileState = {status: 'unlinked'};
let knownText = '';
let pendingText: string | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let listener: (() => void) | undefined;

export const projectFileSupported = () => typeof (window as any).showOpenFilePicker === 'function';
export const projectFileState = (): ProjectFileState => ({...state});
export function onProjectFileChange(fn: () => void) { listener = fn; }
function setState(next: ProjectFileState) { state = next; listener?.(); }

/** Pure decision used before writing: never overwrite an external edit. */
export function fileSaveDecision(known: string, currentFile: string, next: string): 'write' | 'unchanged' | 'conflict' {
  if (currentFile === next) return 'unchanged';
  if (known && currentFile !== known) return 'conflict';
  return 'write';
}

function idb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('freedom-studio', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('handles');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function storeHandle(value: Handle) {
  try {
    const db = await idb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('handles', 'readwrite');
      tx.objectStore('handles').put(value, 'project-file');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch { /* reconnecting is a convenience, not a requirement */ }
}
async function loadHandle(): Promise<Handle> {
  try {
    const db = await idb();
    return await new Promise(resolve => {
      const request = db.transaction('handles').objectStore('handles').get('project-file');
      request.onsuccess = () => resolve(request.result ?? null);
      request.onerror = () => resolve(null);
    });
  } catch { return null; }
}

async function permission(next: Handle, request = false): Promise<boolean> {
  const options = {mode: 'readwrite'};
  if (await next.queryPermission?.(options) === 'granted') return true;
  if (request && await next.requestPermission?.(options) === 'granted') return true;
  return false;
}
async function readHandle(next: Handle): Promise<string> {
  const file = await next.getFile();
  return await file.text();
}
function link(next: Handle, text: string) {
  handle = next;
  knownText = text;
  pendingText = null;
  setState({status: 'linked', name: next.name, at: Date.now()});
  void storeHandle(next);
}

const pickerTypes = [{description: 'Projeto FreeDOM', accept: {'application/json': ['.json', '.freedom.json']}}];

/** Reconnect to the previously linked file. Returns its text when readable. */
export async function restoreProjectFile(): Promise<string | null> {
  if (!projectFileSupported()) { setState({status: 'unsupported'}); return null; }
  const saved = await loadHandle();
  if (!saved) return null;
  handle = saved;
  if (!await permission(saved)) {
    setState({status: 'needs-permission', name: saved.name, message: 'Clique em Abrir arquivo para reconectar ' + saved.name});
    return null;
  }
  try {
    const text = await readHandle(saved);
    link(saved, text);
    return text;
  } catch {
    setState({status: 'error', name: saved.name, message: 'Não consegui ler ' + saved.name});
    return null;
  }
}

/** User-gesture reconnect/open: asks permission for the remembered file first. */
export async function openProjectFile(): Promise<string | null> {
  if (!projectFileSupported()) { setState({status: 'unsupported', message: 'Este navegador não abre arquivo direto; use Importar/Exportar.'}); return null; }
  if (handle && state.status === 'needs-permission' && await permission(handle, true)) {
    const text = await readHandle(handle);
    link(handle, text);
    return text;
  }
  const [picked] = await (window as any).showOpenFilePicker({id: 'freedom-projects', types: pickerTypes, multiple: false});
  if (!await permission(picked, true)) throw Error('Sem permissão para gravar nesse arquivo.');
  const text = await readHandle(picked);
  link(picked, text);
  return text;
}

/** Save-as: choose the project file once; later edits autosave into it. */
export async function saveProjectFileAs(suggestedName: string, text: string): Promise<boolean> {
  if (!projectFileSupported()) { setState({status: 'unsupported', message: 'Este navegador não grava arquivo direto; use Exportar.'}); return false; }
  const picked = await (window as any).showSaveFilePicker({id: 'freedom-projects', suggestedName, types: pickerTypes});
  if (!await permission(picked, true)) throw Error('Sem permissão para gravar nesse arquivo.');
  link(picked, '');
  await writeNow(text, true);
  return state.status === 'linked';
}

async function writeNow(text: string, force = false): Promise<boolean> {
  if (!handle) return false;
  try {
    if (!await permission(handle)) {
      setState({status: 'needs-permission', name: handle.name, message: 'Reconecte o arquivo para continuar salvando nele.'});
      return false;
    }
    const current = await readHandle(handle).catch(() => '');
    const decision = force ? 'write' : fileSaveDecision(knownText, current, text);
    if (decision === 'conflict') {
      setState({status: 'conflict', name: handle.name, message: handle.name + ' mudou fora do Studio. Não sobrescrevi; abra o arquivo para recarregar ou salve como outro.'});
      return false;
    }
    if (decision === 'write') {
      setState({status: 'saving', name: handle.name});
      const writable = await handle.createWritable();
      await writable.write(text);
      await writable.close();
    }
    knownText = text;
    pendingText = null;
    setState({status: 'linked', name: handle.name, at: Date.now()});
    return true;
  } catch (error) {
    setState({status: 'error', name: handle?.name, message: 'Falha ao gravar no arquivo: ' + (error instanceof Error ? error.message : String(error))});
    return false;
  }
}

/** Stops writing into the linked file: the next project is a different one. */
export async function unlinkProjectFile() {
  await flushProjectFileSave();
  handle = null;
  knownText = '';
  setState({status: 'unlinked'});
  await storeHandle(null);
}

/** Debounced autosave into the linked file; browser autosave already happened. */
export function scheduleProjectFileSave(text: string) {
  if (!handle || state.status === 'conflict') return;
  pendingText = text;
  clearTimeout(timer);
  timer = setTimeout(() => { if (pendingText) void writeNow(pendingText); }, 450);
}
export async function flushProjectFileSave() {
  clearTimeout(timer);
  if (pendingText) await writeNow(pendingText);
}
export const projectFilePending = () => pendingText !== null;

/** External edit (e.g. by the AI) while the Studio is open. */
export async function checkExternalProjectFileChange(): Promise<string | null> {
  if (!handle || pendingText || state.status !== 'linked') return null;
  try {
    if (!await permission(handle)) return null;
    const text = await readHandle(handle);
    if (text && text !== knownText) {
      knownText = text;
      setState({status: 'linked', name: handle.name, at: Date.now()});
      return text;
    }
  } catch { /* a transient read failure is not an edit */ }
  return null;
}
