/** Snapshot undo/redo shared by the authoring editors. Values are JSON data.
 * Bounded twice: at most 50 steps and about 16 MB of snapshots, whichever
 * comes first, so a big project never makes undo itself heavy. */
type Entry<T> = {value: T; bytes: number};
export class History<T> {
  private past: Entry<T>[] = [];
  private future: Entry<T>[] = [];
  private value: T;
  private readonly limit: number;
  private readonly maxBytes: number;
  constructor(initial: T, limit = 50, maxBytes = 16_000_000) {
    this.value = structuredClone(initial);
    this.limit = limit;
    this.maxBytes = maxBytes;
  }
  get current(): T { return structuredClone(this.value); }
  get canUndo() { return this.past.length > 0; }
  get canRedo() { return this.future.length > 0; }
  get depth() { return this.past.length; }
  private entry(value: T): Entry<T> { return {value, bytes: JSON.stringify(value).length}; }
  private trim() {
    let total = this.past.reduce((sum, e) => sum + e.bytes, 0);
    while (this.past.length > this.limit || (this.past.length > 1 && total > this.maxBytes)) {
      total -= this.past.shift()!.bytes;
    }
  }
  /** Returns false when nothing changed, so no-op edits do not pollute undo. */
  commit(next: T): boolean {
    if (JSON.stringify(next) === JSON.stringify(this.value)) return false;
    this.past.push(this.entry(this.value));
    this.trim();
    this.value = structuredClone(next);
    this.future = [];
    return true;
  }
  undo() {
    const p = this.past.pop();
    if (p !== undefined) { this.future.push(this.entry(this.value)); this.value = p.value; }
    return this.current;
  }
  redo() {
    const n = this.future.pop();
    if (n !== undefined) { this.past.push(this.entry(this.value)); this.trim(); this.value = n.value; }
    return this.current;
  }
}
