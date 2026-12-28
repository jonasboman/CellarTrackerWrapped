import { parseCsv } from './csv.js';

// The browser fetches directly from CellarTracker, which allows requests from other sites.
// Credentials are only held in memory during the requests: they are not stored and pass through no other server.
const URL_BASE = 'https://www.cellartracker.com/xlquery.asp';
export class LoginError extends Error {}

async function table(name, user, password) {
  const query = new URLSearchParams({ User: user, Password: password, Format: 'csv', Table: name });
  const res = await fetch(`${URL_BASE}?${query}`, {
    credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(60000),
  });
  if (!res.ok) throw new Error(`CellarTracker responded with ${res.status}`);
  const text = new TextDecoder('windows-1252').decode(await res.arrayBuffer());
  if (/not logged into/i.test(text.slice(0, 300))) throw new LoginError();
  if (/^\s*</.test(text)) throw new Error('Unexpected response');
  return parseCsv(text);
}

export async function fetchAll(user, password) {
  // The first request runs alone, so a mistyped password only causes one failed attempt.
  const bottles = await table('Bottles', user, password);
  const [purchases, notes] = await Promise.all([table('Purchase', user, password), table('Notes', user, password)]);
  return { bottles, purchases, notes };
}
