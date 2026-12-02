// "Machines needed per day" as a PDF. jsPDF is loaded only when the button is clicked.
import { WD, dt, fmtDay, todayStr } from './model';

export async function downloadMachinesPdf({ M, C, ds, rows, search }) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const hasInv = Object.keys(M.inventory).length > 0;
  const lead = hasInv ? 3 : 2; // columns before the first date
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

  doc.setFont('helvetica', 'bold').setFontSize(16).text('Machines needed per day', 8, 13);
  doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(90);
  doc.text(`${fmtDay(ds[0])} ${ds[0].slice(0, 4)} to ${fmtDay(ds[ds.length - 1])} ${ds[ds.length - 1].slice(0, 4)}  |  made ${todayStr()}${search ? `  |  search: "${search}"` : ''}${hasInv ? '  |  red = more than available' : ''}`, 8, 19);

  const head = [['Machine', ...(hasInv ? ['Available'] : []), 'Peak', ...ds.map(d => `${dt(d).getDate()}\n${WD[dt(d).getDay()]}`)]];
  const body = rows.map(m => {
    const v = ds.map(d => C.perDay[d][m] || 0);
    return [m, ...(hasInv ? [M.inventory[m] ?? ''] : []), Math.max(...v), ...v.map(x => x || '')];
  });
  // totals cover every machine type, the same as on the page
  const foot = [['Total machines', ...(hasInv ? [''] : []), '', ...ds.map(d => C.total[d] || '-')]];

  autoTable(doc, {
    head, body, foot,
    startY: 23,
    margin: { left: 8, right: 8, top: 10, bottom: 10 },
    theme: 'grid',
    showFoot: 'lastPage',
    rowPageBreak: 'avoid', // never split one machine over two pages
    styles: { fontSize: 8, cellPadding: 1.2, halign: 'center', valign: 'middle', lineColor: [217, 220, 234], lineWidth: 0.15 },
    headStyles: { fillColor: [43, 58, 140], textColor: 255 },
    footStyles: { fillColor: [232, 234, 246], textColor: 20, fontStyle: 'bold' },
    columnStyles: { 0: { halign: 'left', cellWidth: 48 } },
    // many dates: continue on further pages, repeating the machine name
    horizontalPageBreak: true,
    horizontalPageBreakRepeat: 0,
    didParseCell: h => {
      const c = h.column.index;
      if (h.section !== 'body') return;
      const av = hasInv ? M.inventory[h.row.raw[0]] : undefined;
      if (c === lead - 1) h.cell.styles.fontStyle = 'bold';
      if (c >= lead && h.cell.raw !== '') {
        if (av !== undefined && h.cell.raw > av) Object.assign(h.cell.styles, { fillColor: [253, 233, 228], textColor: [217, 72, 43], fontStyle: 'bold' });
        else h.cell.styles.fillColor = [236, 238, 250];
      }
    },
  });

  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    doc.setFontSize(8).setTextColor(130).text(`Page ${p} of ${pages}`, 289, 205, { align: 'right' });
  }
  doc.save(`machines-needed_${ds[0]}_to_${ds[ds.length - 1]}.pdf`);
}
