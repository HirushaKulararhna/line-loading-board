// Where the "Enter damage" page keeps its lines.
// Right now they are saved in this phone / computer (localStorage), so the page works without a database.
// To use a database (Supabase) later, only this file changes: keep the same 4 functions and the same fields.
const KEY = 'damage-entries-v1';

// fields of one entry: id, entryDate (YYYY-MM-DD), finishingLine, sewingLine, so, damage, toSewing, toWashing,
// repair, received, returnedBy, receivedBy, receivedDate, note, createdAt
const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } };
const write = list => localStorage.setItem(KEY, JSON.stringify(list));

export async function listEntries() { return read().sort((a, b) => (b.entryDate || '').localeCompare(a.entryDate || '') || b.createdAt - a.createdAt); }
export async function addEntry(e) { const list = read(); const row = { ...e, id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, createdAt: Date.now() }; write([...list, row]); return row; }
export async function updateEntry(id, e) { write(read().map(r => (r.id === id ? { ...r, ...e } : r))); }
export async function deleteEntry(id) { write(read().filter(r => r.id !== id)); }
