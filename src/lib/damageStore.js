// Where the "Enter damage" page keeps its lines.
// Right now they are saved in this phone / computer (localStorage), so the page works without a database.
// To use a database (Supabase) later, only this file changes: keep the same 4 functions and the same fields.
//
// One entry = one row of the damage.xlsx sheet:
//   id, createdAt, finishingLine ('Line 1'..'Line 5' = the tab), entryDate (YYYY-MM-DD), sewingLine, so,
//   damage, toSewing, toWashing, repair, recvSewing, recvWashing, returnedBy, receivedBy, receivedDate (YYYY-MM-DD or '')
const KEY = 'damage-entries-v2', OLD = 'damage-entries-v1';

const parse = k => { try { return JSON.parse(localStorage.getItem(k) || '[]'); } catch { return []; } };
function read() {
  const old = parse(OLD); // lines saved by the first version of the page: move them over once
  if (old.length) {
    const moved = old.map(e => ({ ...e, recvSewing: e.recvSewing ?? e.received ?? 0, recvWashing: e.recvWashing ?? 0, toSewing: e.toSewing ?? 0, toWashing: e.toWashing ?? 0 }));
    localStorage.setItem(KEY, JSON.stringify([...parse(KEY), ...moved])); localStorage.removeItem(OLD);
  }
  return parse(KEY);
}
const write = list => localStorage.setItem(KEY, JSON.stringify(list));

export async function listEntries() { return read().sort((a, b) => (a.entryDate || '').localeCompare(b.entryDate || '') || a.createdAt - b.createdAt); }
export async function addEntry(e) { const row = { ...e, id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, createdAt: Date.now() }; write([...read(), row]); return row; }
export async function updateEntry(id, e) { write(read().map(r => (r.id === id ? { ...r, ...e } : r))); }
export async function deleteEntry(id) { write(read().filter(r => r.id !== id)); }
