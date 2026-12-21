// PDFs for the three Breakdown tickets pages. jsPDF is loaded only when a button is clicked.
import { WD, dt, fmtDay, todayStr } from './model';
import { approvals, fmtMin, fmtStamp, hours, isSpecial, mechanicHours, waiting } from './tickets';

const BLUE = [43, 58, 140], SOFT = [236, 238, 250], LINE = [217, 220, 234];
const nameOf = s => s || 'Not known';

async function start(title, sub) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  doc.setFont('helvetica', 'bold').setFontSize(16).text(title, 8, 13);
  doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(90).text(`${sub}  |  made ${todayStr()}`, 8, 19);
  return { doc, autoTable, y: 24 };
}
const heading = (S, text) => {
  const { doc } = S;
  if (S.y > 185) { doc.addPage(); S.y = 14; }
  doc.setFont('helvetica', 'bold').setFontSize(11).setTextColor(30).text(text, 8, S.y + 4);
  S.y += 7;
};
const table = (S, opts) => {
  S.autoTable(S.doc, {
    startY: S.y, margin: { left: 8, right: 8, top: 10, bottom: 10 }, theme: 'grid', rowPageBreak: 'avoid',
    styles: { fontSize: 8, cellPadding: 1.3, valign: 'middle', lineColor: LINE, lineWidth: 0.15 },
    headStyles: { fillColor: BLUE, textColor: 255 }, footStyles: { fillColor: [232, 234, 246], textColor: 20, fontStyle: 'bold' },
    ...opts,
  });
  S.y = S.doc.lastAutoTable.finalY + 8;
};
const finish = (S, file) => {
  const { doc } = S, pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) doc.setPage(p), doc.setFontSize(8).setTextColor(130).text(`Page ${p} of ${pages}`, 289, 205, { align: 'right' });
  doc.save(file);
};
const kpiLine = (S, items) => { S.doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor(30).text(items.join('     '), 8, S.y + 3); S.y += 9; };

/* ---------- Mechanic hours ---------- */
export async function downloadMechanicsPdf({ T, from, to }) {
  const H = mechanicHours(T.tickets, from, to);
  const S = await start('Mechanic hours', `Repairs finished ${fmtDay(from)} to ${fmtDay(to)}`);
  const mechDays = H.rows.reduce((a, r) => a + r.workDays, 0);
  kpiLine(S, [`Mechanics: ${H.rows.length}`, `Tickets repaired: ${H.tickets}`, `Total repair hours: ${hours(H.total)}`, `Hours per mechanic per day: ${mechDays ? hours(H.total / mechDays) : '-'}`]);
  table(S, {
    head: [['Mechanic', ...H.dates.map(d => `${dt(d).getDate()} ${WD[dt(d).getDay()]}`), 'Total hours', 'Tickets', 'Hours per day']],
    body: H.rows.map(r => [r.name, ...H.dates.map(d => (r.count[d] ? `${hours(r.days[d] || 0)} (${r.count[d]})` : '')), hours(r.total), r.tickets, r.workDays ? hours(r.total / r.workDays) : '-']),
    foot: [['All mechanics', ...H.dates.map(d => `${hours(H.dayTotals[d])} (${H.dayCounts[d]})`), hours(H.total), H.tickets, '']],
    showFoot: 'lastPage', styles: { fontSize: 8, cellPadding: 1.3, halign: 'center', valign: 'middle', lineColor: LINE, lineWidth: 0.15 },
    columnStyles: { 0: { halign: 'left', cellWidth: 38 } }, horizontalPageBreak: true, horizontalPageBreakRepeat: 0,
    didParseCell: h => { if (h.section === 'body' && h.column.index > 0 && h.cell.raw !== '') h.cell.styles.fillColor = SOFT; },
  });
  S.doc.setFontSize(8).setTextColor(110).text('Hours are the "Repair Time" on each ticket, counted on the day the repair finished. Number in brackets = tickets.', 8, S.y - 3);

  // every machine each mechanic repaired in these dates (same tickets as the mechanic's popup on the page)
  S.doc.addPage(); S.y = 14;
  S.doc.setFont('helvetica', 'bold').setFontSize(14).setTextColor(30).text('Machines repaired by each mechanic', 8, S.y + 3);
  S.doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(110).text('Repair time colour: red = over 1 hour, orange = 45 min to 1 hour, green = under 45 min, purple = special machine (takes about 2 h).', 8, S.y + 8);
  S.y += 12;
  const RED = [217, 72, 43], ORANGE = [204, 120, 20], GREEN = [34, 139, 84], PURPLE = [124, 58, 190];
  for (const m of H.rows) {
    const list = T.tickets.filter(t => t.mechanic === m.name && t.repairEnd && t.repairEnd.date >= from && t.repairEnd.date <= to).sort((a, b) => b.repairEnd.min - a.repairEnd.min);
    if (S.y > 175) { S.doc.addPage(); S.y = 14; }
    heading(S, `${m.name}  -  ${list.length} ticket${list.length === 1 ? '' : 's'}, ${hours(m.total)} hours`);
    table(S, {
      head: [['Ticket', 'Finished', 'Machine', 'Serial', 'Line', 'Repair time', 'Status', 'Approved by']],
      body: list.map(t => [t.id, fmtStamp(t.repairEnd.min), t.machine + (isSpecial(t.machine) ? ' (special)' : ''), t.serial || '-', t.line, t.repairMin ? fmtMin(t.repairMin) : '0 (not written)', t.status, t.approver || '-']),
      columnStyles: { 2: { cellWidth: 70 } },
      didParseCell: h => {
        if (h.section !== 'body' || h.column.index !== 5) return;
        const t = list[h.row.index], mn = t.repairMin;
        h.cell.styles.fontStyle = 'bold';
        h.cell.styles.textColor = isSpecial(t.machine) ? PURPLE : !mn ? [120, 120, 120] : mn > 60 ? RED : mn >= 45 ? ORANGE : GREEN;
      },
    });
  }
  finish(S, `mechanic-hours_${from}_to_${to}.pdf`);
}

/* ---------- Waiting for approval ---------- */
export async function downloadWaitingPdf({ T }) {
  const W = waiting(T);
  const S = await start('Waiting for approval', `Repaired tickets that a supervisor has not approved  |  counted up to ${fmtStamp(T.asOf)}`);
  kpiLine(S, [`Waiting for approval: ${W.pending.length}`, `Waiting the longest: ${W.pending.length ? fmtMin(W.longest) : '-'}`, `Not repaired yet: ${W.notRepaired}`]);
  if (W.sups.length) {
    heading(S, 'Which supervisor has not approved');
    table(S, {
      head: [['Supervisor', 'Line no', 'Tickets waiting', 'Waiting the longest']],
      body: W.sups.map(s => [nameOf(s.name), s.lines, s.n, fmtMin(s.longest)]),
    });
    heading(S, 'All tickets waiting');
    table(S, {
      head: [['Ticket', 'Supervisor', 'Line no', 'Machine', 'Mechanic', 'Repair finished', 'Waiting']],
      body: W.pending.map(t => [t.id, nameOf(t.supervisor), t.line, t.machine + (t.serial ? ` - ${t.serial}` : ''), t.mechanic || '-', t.repairEnd ? fmtStamp(t.repairEnd.min) : '-', fmtMin(t.waitMin)]),
    });
  } else {
    S.doc.setFontSize(11).setTextColor(30).text('Every repaired ticket has been approved.', 8, S.y + 4);
  }
  finish(S, `waiting-for-approval_${todayStr()}.pdf`);
}

/* ---------- Approval time ---------- */
export async function downloadApprovalsPdf({ T, from, to }) {
  const A = approvals(T.tickets, from, to);
  const waitingN = T.tickets.filter(x => x.status === 'Pending for Approval').length;
  const S = await start('Approval time', `Tickets whose repair finished ${fmtDay(from)} to ${fmtDay(to)}`);
  kpiLine(S, [`Tickets approved: ${A.done.length}`, `Average approval time: ${A.done.length ? fmtMin(A.avg) : '-'}`, `Slowest approval: ${A.done.length ? fmtMin(A.longest) : '-'}`, `Not approved yet: ${waitingN}`]);
  heading(S, 'Approval time by supervisor (slowest average first)');
  table(S, {
    head: [['Supervisor', 'Line no', 'Tickets approved', 'Average time', 'Slowest']],
    body: A.sups.length ? A.sups.map(s => [s.name, s.lines, s.n, fmtMin(s.avg), fmtMin(s.longest)]) : [[{ content: 'No approved tickets in these dates.', colSpan: 5 }]],
  });
  if (A.slowest.length) {
    heading(S, '10 slowest approvals');
    table(S, {
      head: [['Ticket', 'Supervisor', 'Line no', 'Machine', 'Repair finished', 'Approval time']],
      body: A.slowest.map(x => [x.id, x.approver, x.line, x.machine + (x.serial ? ` - ${x.serial}` : ''), x.repairEnd ? fmtStamp(x.repairEnd.min) : '-', fmtMin(x.approvalMin)]),
    });
  }
  finish(S, `approval-time_${from}_to_${to}.pdf`);
}
