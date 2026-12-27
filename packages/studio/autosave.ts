/** Local autosave with a last-known-good backup and corrupt-data preservation. */
export type StorageLike = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};
export type SaveState = {
  status: 'saved' | 'error' | 'recovered' | 'empty';
  at?: number;
  message?: string;
};

const BACKUP_EVERY_MS = 60_000;

export class Autosave<T> {
  private state: SaveState = {status: 'empty'};
  private lastBackupAt = 0;

  // Explicit fields: Node runs the tests by stripping types, which rejects parameter properties.
  private storage: StorageLike;
  private key: string;
  private parse: (raw: string) => T;
  private serialize: (value: T) => string;
  private now: () => number;

  constructor(storage: StorageLike, key: string, parse: (raw: string) => T, serialize: (value: T) => string, now: () => number = Date.now) {
    this.storage = storage; this.key = key; this.parse = parse; this.serialize = serialize; this.now = now;
  }

  get saveState(): SaveState { return {...this.state}; }
  private get backupKey() { return this.key + ':backup'; }
  private get corruptKey() { return this.key + ':corrupt'; }
  private get metaKey() { return this.key + ':meta'; }

  load(fallback: () => T): T {
    const raw = this.storage.getItem(this.key);
    if (raw) {
      try {
        const value = this.parse(raw);
        this.state = {status: 'saved', at: this.readMetaAt()};
        return value;
      } catch {
        // Never silently throw away a broken save: keep the exact bytes for
        // recovery, then try the last-known-good backup.
        try { if (!this.storage.getItem(this.corruptKey)) this.storage.setItem(this.corruptKey, raw); } catch { /* quota */ }
        const backup = this.storage.getItem(this.backupKey);
        if (backup) {
          try {
            const value = this.parse(backup);
            this.state = {status: 'recovered', at: this.now(), message: 'Autosave principal estava inválido; recuperei o backup anterior.'};
            return value;
          } catch { /* fall through to fallback */ }
        }
        this.state = {status: 'error', message: 'Autosave inválido preservado para recuperação; abri o exemplo sem apagar o original.'};
        return fallback();
      }
    }
    this.state = {status: 'empty'};
    return fallback();
  }

  /** Force the current value into the backup slot before a destructive replace. */
  backup(value: T): boolean {
    try {
      this.storage.setItem(this.backupKey, this.serialize(value));
      this.lastBackupAt = this.now();
      return true;
    } catch { return false; }
  }

  save(value: T): boolean {
    try {
      const raw = this.serialize(value);
      this.parse(raw); // only persist data we know we can read back
      const previous = this.storage.getItem(this.key);
      if (previous && previous !== raw && this.now() - this.lastBackupAt >= BACKUP_EVERY_MS) {
        try {
          this.parse(previous);
          this.storage.setItem(this.backupKey, previous);
          this.lastBackupAt = this.now();
        } catch { /* keep the older backup */ }
      }
      this.storage.setItem(this.key, raw);
      const at = this.now();
      try { this.storage.setItem(this.metaKey, JSON.stringify({at, bytes: raw.length})); } catch { /* metadata is optional */ }
      this.state = {status: 'saved', at};
      return true;
    } catch {
      this.state = {status: 'error', at: this.now(), message: 'Não foi possível salvar no navegador; exporte o projeto.'};
      return false;
    }
  }

  private readMetaAt(): number | undefined {
    try {
      const meta = JSON.parse(this.storage.getItem(this.metaKey) ?? 'null') as {at?: unknown} | null;
      return typeof meta?.at === 'number' ? meta.at : undefined;
    } catch { return undefined; }
  }
}
