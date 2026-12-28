import { parseCsv } from './csv.js';

// Reads export files that the user has saved from CellarTracker, as an alternative to signing in.
// The files are only read in the browser's memory: nothing in this module sends or stores anything.
export class FileError extends Error {
  constructor(reason) { super(reason); this.reason = reason; }
}

// The export has no reliable file names, so each table is recognized by columns that only it has.
const SIGNATURES = {
  bottles: ['BottleState', 'PurchaseDate', 'ConsumptionDate', 'ShortType'],
  purchases: ['PurchaseDate', 'StoreName', 'Price', 'ExchangeRate'],
  notes: ['TastingDate', 'TastingNotes', 'Rating'],
};
export const TABLES = Object.keys(SIGNATURES);

// Exports are Windows-1252, but a page saved from the browser or a spreadsheet may be UTF-8.
function decode(buffer) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buffer); }
  catch { return new TextDecoder('windows-1252').decode(buffer); }
}

export function readExport(buffer) {
  const text = decode(buffer);
  if (/not logged into/i.test(text.slice(0, 300))) throw new FileError('signedOut');
  const { columns, rows } = parseCsv(text);
  const table = TABLES.find(t => SIGNATURES[t].every(c => columns.includes(c)));
  if (!table) throw new FileError('unknown');
  return { table, rows };
}
