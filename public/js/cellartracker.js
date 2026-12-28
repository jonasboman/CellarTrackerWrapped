import { parseCsv } from './csv.js';

// The browser fetches directly from CellarTracker, which allows requests from other sites.
// Credentials are only held in memory during the requests: they are not stored and pass through no other server.
const URL_BASE = 'https://www.cellartracker.com/xlquery.asp';
export class LoginError extends Error {}
class StatusError extends Error {}

// Why fetching failed, in the words used by the usage statistics.
export function failure(err) {
  if (err instanceof LoginError) return 'login';
  if (err instanceof StatusError) return 'fetch-status';
  if (err?.name === 'TimeoutError') return 'fetch-timeout';
  return err instanceof TypeError ? 'fetch-network' : 'fetch-other'; // fetch() throws TypeError when it can't connect
}

// CellarTracker reads query strings as Windows-1252, not UTF-8, so "å" must be sent as %E5.
const BYTES = new Map([...new TextDecoder('windows-1252').decode(Uint8Array.from({ length: 128 }, (_, i) => i + 128))].map((c, i) => [c, i + 128]));

export function encodeParam(value) {
  const chars = [...value.normalize('NFC')];
  // Characters that don't exist in Windows-1252 can't be sent that way; UTF-8 is the best remaining guess.
  if (chars.some(c => c > '\x7f' && !BYTES.has(c))) return encodeURIComponent(value);
  return chars.map(c => (BYTES.has(c) ? `%${BYTES.get(c).toString(16).toUpperCase()}` : encodeURIComponent(c))).join('');
}

async function table(name, user, password) {
  const query = `User=${encodeParam(user)}&Password=${encodeParam(password)}&Format=csv&Table=${name}`;
  const res = await fetch(`${URL_BASE}?${query}`, {
    credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(60000),
  });
  if (!res.ok) throw new StatusError(`CellarTracker responded with ${res.status}`);
  const text = new TextDecoder('windows-1252').decode(await res.arrayBuffer());
  if (/not logged into/i.test(text.slice(0, 300))) throw new LoginError();
  if (/^\s*</.test(text)) throw new Error('Unexpected response');
  return parseCsv(text).rows;
}

export async function fetchAll(user, password) {
  // The first request runs alone, so a mistyped password only causes one failed attempt.
  const bottles = await table('Bottles', user, password);
  const [purchases, notes] = await Promise.all([table('Purchase', user, password), table('Notes', user, password)]);
  return { bottles, purchases, notes };
}
