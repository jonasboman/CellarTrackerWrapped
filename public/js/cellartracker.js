import { parseCsv } from './csv.js';

// Webbläsaren hämtar direkt från CellarTracker, som tillåter anrop från andra webbplatser.
// Uppgifterna finns bara i minnet under anropen: de sparas inte och passerar ingen annan server.
const URL_BASE = 'https://www.cellartracker.com/xlquery.asp';
export class LoginError extends Error {}

async function table(name, user, password) {
  const query = new URLSearchParams({ User: user, Password: password, Format: 'csv', Table: name });
  const res = await fetch(`${URL_BASE}?${query}`, {
    credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(60000),
  });
  if (!res.ok) throw new Error(`CellarTracker svarade ${res.status}`);
  const text = new TextDecoder('windows-1252').decode(await res.arrayBuffer());
  if (/not logged into/i.test(text.slice(0, 300))) throw new LoginError();
  if (/^\s*</.test(text)) throw new Error('Oväntat svar');
  return parseCsv(text);
}

export async function fetchAll(user, password) {
  // Första anropet ensamt, så att ett felskrivet lösenord bara ger ett misslyckat försök.
  const bottles = await table('Bottles', user, password);
  const [purchases, notes] = await Promise.all([table('Purchase', user, password), table('Notes', user, password)]);
  return { bottles, purchases, notes };
}
