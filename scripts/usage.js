// Prints usage for the last 30 days (or the period given): npm run usage -- 7, npm run usage -- 24h
import { period, totals } from './analytics.js';

try {
  const rows = await totals(period(process.argv[2] ?? 30));
  if (rows.length) console.table(rows);
  else console.log('No events in this period.');
} catch (err) { console.error(err.message); process.exitCode = 1; }
