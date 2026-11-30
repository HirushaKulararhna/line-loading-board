// Adds a new style, or changes an existing one, inside the "Layout MC" tab of the plan .xlsx.
// It edits only the cells it needs inside the .xlsx (a zip of XML files), so colours, tables,
// the Prod Plan tab and the Summary tab formulas stay exactly as they were.
import JSZip from 'jszip';

const NOF = { createFolders: false };
const norm = s => String(s ?? '').replace(/\s+/g, ' ').trim().toLowerCase();
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const unesc = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const colNum = L => [...L].reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0);
const CELL = /<c\b[^>]*?(?:\/>|>[\s\S]*?<\/c>)/g;
const attr = (xml, name) => { const m = xml.match(new RegExp(`\\b${name}="([^"]*)"`)); return m ? m[1] : null; };
const refOf = c => { const m = c.match(/^<c\b[^>]*?\br="([A-Z]+)(\d+)"/); return m ? { col: m[1], row: +m[2] } : null; };

function sharedStrings(xml) {
  if (!xml) return [];
  return [...xml.matchAll(/<si\b[^>]*?(?:\/>|>([\s\S]*?)<\/si>)/g)].map(m => unesc([...(m[1] || '').matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map(x => x[1]).join('')));
}
function cellText(c, sst) {
  const t = attr(c.match(/^<c\b[^>]*>/)[0], 't');
  if (t === 's') { const v = c.match(/<v>([\s\S]*?)<\/v>/); return v ? sst[+v[1]] ?? '' : ''; }
  if (t === 'inlineStr') return unesc([...c.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map(x => x[1]).join(''));
  const v = c.match(/<v>([\s\S]*?)<\/v>/); return v ? unesc(v[1]) : '';
}

// returns the row xml with one cell set (value: number | string | null for empty)
function setCell(rowXml, col, rowNo, value, styleFallback) {
  const ref = col + rowNo;
  const cells = [...rowXml.matchAll(CELL)];
  const old = cells.find(m => { const r = refOf(m[0]); return r && r.col === col; });
  const s = (old ? attr(old[0].match(/^<c\b[^>]*>/)[0], 's') : null) ?? styleFallback ?? null;
  const sa = s != null ? ` s="${s}"` : '';
  let neu;
  if (value === null || value === '' || value === undefined) neu = `<c r="${ref}"${sa}/>`;
  else if (typeof value === 'number') neu = `<c r="${ref}"${sa}><v>${value}</v></c>`;
  else neu = `<c r="${ref}"${sa} t="inlineStr"><is><t xml:space="preserve">${esc(value)}</t></is></c>`;
  if (old) return rowXml.slice(0, old.index) + neu + rowXml.slice(old.index + old[0].length);
  const after = cells.find(m => colNum(refOf(m[0]).col) > colNum(col));
  if (after) return rowXml.slice(0, after.index) + neu + rowXml.slice(after.index);
  const close = rowXml.lastIndexOf('</row>');
  if (close >= 0) return rowXml.slice(0, close) + neu + rowXml.slice(close);
  return rowXml.replace(/\/>$/, '>') + neu + '</row>'; // self-closed empty row
}
const noSpans = r => r.replace(/(<row\b[^>]*?)\s+spans="[^"]*"/, '$1');

/**
 * bytes: the plan .xlsx file. edit: { key, product, counts: {machine name: number}, isNew }
 * returns { bytes: Uint8Array, row, created }
 */
export async function editStyleInPlan(bytes, edit, layoutTab = 'Layout MC') {
  const zip = await JSZip.loadAsync(bytes, { createFolders: false });
  const read = async p => (zip.file(p) ? zip.file(p).async('string') : null);

  // find the Layout sheet file
  const wbXml = await read('xl/workbook.xml'), rels = await read('xl/_rels/workbook.xml.rels');
  const sheets = [...wbXml.matchAll(/<sheet\b[^>]*>/g)].map(m => ({ name: unesc(attr(m[0], 'name') || ''), rid: attr(m[0], 'r:id') }));
  const sh = sheets.find(x => norm(x.name) === norm(layoutTab)) || sheets.find(x => norm(x.name).includes('layout'));
  if (!sh) throw new Error('Could not find the "Layout MC" tab in this file.');
  const rel = [...rels.matchAll(/<Relationship\b[^>]*>/g)].map(m => m[0]).find(r => attr(r, 'Id') === sh.rid);
  const target = attr(rel, 'Target').replace(/^\//, '').replace(/^(?!xl\/)/, 'xl/');
  let xml = await read(target);
  const sst = sharedStrings(await read('xl/sharedStrings.xml'));

  const a = xml.indexOf('<sheetData>') + '<sheetData>'.length, b = xml.indexOf('</sheetData>');
  const rows = [...xml.slice(a, b).matchAll(/<row\b[^>]*?(?:\/>|>[\s\S]*?<\/row>)/g)].map(m => ({ r: +attr(m[0], 'r'), xml: m[0] }));

  // header row: the row that has the word "Product"
  let hdr = null, pcol = '';
  for (const row of rows) {
    for (const c of row.xml.matchAll(CELL)) if (norm(cellText(c[0], sst)) === 'product') { hdr = row; pcol = refOf(c[0]).col; break; }
    if (hdr) break;
  }
  if (!hdr) throw new Error('Layout MC: could not find the header row with "Product".');
  const hdrCells = [...hdr.xml.matchAll(CELL)].map(m => ({ col: refOf(m[0]).col, text: cellText(m[0], sst) }));
  const keyCol = hdrCells.find(c => colNum(c.col) === colNum(pcol) + 1).col;
  const totalCol = (hdrCells.find(c => norm(c.text) === 'total machine') || {}).col;
  if (!totalCol) throw new Error('Layout MC: could not find the "Total Machine" column.');
  const machCols = hdrCells.filter(c => c.text && colNum(c.col) >= colNum(pcol) + 2 && colNum(c.col) < colNum(totalCol));

  const keyOf = row => { const c = [...row.xml.matchAll(CELL)].find(m => refOf(m[0]).col === keyCol); return c ? cellText(c[0], sst) : ''; };
  const data = rows.filter(r => r.r > hdr.r);
  const wanted = norm(edit.key);
  let target_ = data.find(r => norm(keyOf(r)) === wanted), created = false, newLast = null;

  if (edit.isNew) {
    if (target_) throw new Error(`A style called "${edit.key}" already exists.`);
    target_ = data.find(r => !norm(keyOf(r)));            // first empty row at the bottom
    if (!target_) {                                       // none free: add a row below, copying the last row's look
      const last = data[data.length - 1];
      const n = last.r + 1;
      let x = last.xml.replace(/(<row\b[^>]*?\br=")\d+(")/, `$1${n}$2`).replace(/(<c\b[^>]*?\br="[A-Z]+)\d+(")/g, `$1${n}$2`);
      x = x.replace(CELL, c => { const m = c.match(/^<c\b[^>]*>/)[0].replace(/\s+t="[^"]*"/, '').replace(/\/?>$/, ''); return `${m}/>`; });
      target_ = { r: n, xml: noSpans(x) }; rows.push(target_); created = true; newLast = n;
    }
  } else if (!target_) throw new Error(`Style "${edit.key}" was not found in the file.`);

  let x = target_.xml; const rn = target_.r;
  // a blank row at the bottom has no look of its own: borrow the look of the last filled row
  const above = [...data].reverse().find(r => r.r < rn && norm(keyOf(r)));
  const styleOf = col => { const c = above && [...above.xml.matchAll(CELL)].find(m => refOf(m[0]).col === col); return c ? attr(c[0].match(/^<c\b[^>]*>/)[0], 's') : null; };
  if (edit.product !== undefined) x = setCell(x, pcol, rn, edit.product || null, styleOf(pcol));
  if (edit.isNew) x = setCell(x, keyCol, rn, /^\d+$/.test(edit.key) && edit.key.length < 15 ? Number(edit.key) : edit.key);
  let total = 0;
  for (const c of machCols) { const n = Math.max(0, Math.round(Number(edit.counts[c.text]) || 0)); total += n; x = setCell(x, c.col, rn, n || null); }
  // total column keeps its formula so Excel stays in step
  const f = 'SUM(tblStyleMachine[[#This Row],[Column2]:[Column632]])';
  const tc = [...x.matchAll(CELL)].find(m => refOf(m[0]).col === totalCol);
  const tf = tc && tc[0].match(/<f>[\s\S]*?<\/f>/);
  const ts = tc ? attr(tc[0].match(/^<c\b[^>]*>/)[0], 's') : null;
  const tcell = `<c r="${totalCol}${rn}"${ts != null ? ` s="${ts}"` : ''}><f>${tf ? tf[0].slice(3, -4) : f}</f><v>${total}</v></c>`;
  x = tc ? x.slice(0, tc.index) + tcell + x.slice(tc.index + tc[0].length) : setCell(x, totalCol, rn, total);
  target_.xml = noSpans(x);

  rows.sort((p, q) => p.r - q.r);
  xml = xml.slice(0, a) + rows.map(r => r.xml).join('') + xml.slice(b);
  if (created) xml = xml.replace(/<dimension ref="([A-Z]+\d+):([A-Z]+)\d+"\/>/, `<dimension ref="$1:$2${newLast}"/>`);
  zip.file(target, xml, NOF);

  // table range grows when a row is added below it
  if (created) {
    const rp = target.replace(/worksheets\/(sheet\d+\.xml)$/, 'worksheets/_rels/$1.rels');
    const sr = await read(rp);
    for (const m of (sr || '').matchAll(/<Relationship\b[^>]*>/g)) {
      if (!/\/table"/.test(m[0])) continue;
      const tp = 'xl/' + attr(m[0], 'Target').replace(/^\.\.\//, '');
      let t = await read(tp);
      if (t) zip.file(tp, t.replace(/\bref="([A-Z]+\d+):([A-Z]+)\d+"/g, `ref="$1:$2${newLast}"`), NOF);
    }
  }
  // make Excel recalculate the Summary tab when the file is opened
  if (/<calcPr\b/.test(wbXml) && !/fullCalcOnLoad/.test(wbXml)) zip.file('xl/workbook.xml', wbXml.replace(/<calcPr\b/, '<calcPr fullCalcOnLoad="1"'), NOF);

  const out = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  return { bytes: out, row: rn, created };
}
