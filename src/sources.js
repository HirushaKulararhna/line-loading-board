// The two data sources of the board: the production plan and the machine list.
import CONFIG from './config';
import { buildModel, modelFromWorkbook } from './lib/model';
import { machinesFromWorkbook, parseMachines } from './lib/machines';
import { ticketsFromWorkbook } from './lib/tickets';
import { damageFromWorkbook, finishingFromWorkbook } from './lib/damage';

const queryId = () => new URLSearchParams(location.search).get('sheet') || '';

export const PLAN_SPEC = {
  key: 'plan', label: 'Plan',
  projectFile: CONFIG.projectFile, pollSeconds: CONFIG.projectPollSeconds, googlePollSeconds: CONFIG.googlePollSeconds,
  googleId: () => queryId() || CONFIG.googleSheetId,
  tabs: [CONFIG.layoutTab, CONFIG.planTab, CONFIG.inventoryTab], optionalTabs: [2],
  fromWorkbook: (XLSX, wb, name) => modelFromWorkbook(XLSX, wb, name, CONFIG),
  fromRows: ([L, P, I]) => buildModel(L, P, I && I.some(r => String(r[0]).trim().toLowerCase() === 'machine') ? I : null, 'Google Sheet'),
};

export const MACHINE_SPEC = {
  key: 'machines', label: 'Machines',
  projectFile: CONFIG.machines.projectFile, pollSeconds: CONFIG.machines.projectPollSeconds, googlePollSeconds: CONFIG.googlePollSeconds,
  googleId: () => queryId() || CONFIG.machines.googleSheetId || CONFIG.googleSheetId,
  tabs: [CONFIG.machines.googleTab],
  fromWorkbook: (XLSX, wb, name) => machinesFromWorkbook(XLSX, wb, name),
  fromRows: ([R]) => parseMachines(R, 'Google Sheet'),
};

export const TICKET_SPEC = {
  key: 'tickets', label: 'Tickets',
  projectFile: CONFIG.tickets.projectFile, pollSeconds: CONFIG.tickets.projectPollSeconds,
  googleId: () => '', tabs: [],
  fromWorkbook: (XLSX, wb, name) => ticketsFromWorkbook(XLSX, wb, name),
  fromRows: () => { throw new Error('Tickets are read from an Excel file only.'); },
};

const excelOnly = () => { throw new Error('This is read from an Excel file only.'); };
export const DAMAGE_SPEC = {
  key: 'damage', label: 'Damage',
  projectFile: CONFIG.finishing.damageFile, pollSeconds: CONFIG.finishing.projectPollSeconds,
  googleId: () => '', tabs: [], fromWorkbook: damageFromWorkbook, fromRows: excelOnly,
};
export const FINISHING_SPEC = {
  key: 'finishing', label: 'System report',
  projectFile: CONFIG.finishing.systemFile, pollSeconds: CONFIG.finishing.projectPollSeconds,
  googleId: () => '', tabs: [], fromWorkbook: finishingFromWorkbook, fromRows: excelOnly,
};
