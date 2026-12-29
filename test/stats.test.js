import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCsv, num, dateParser } from '../public/js/csv.js';
import { prepare, compute, selectableYears, defaultYear } from '../public/js/stats.js';
import { encodeParam } from '../public/js/cellartracker.js';
import { readExport, TABLES } from '../public/js/files.js';
import { demoData } from '../public/js/demo.js';
import { LANGUAGES, DEFAULT, setLanguage, L, money, duration } from '../public/js/i18n.js';

const bottle = o => ({ BottleState: '1', iWine: '1', Vintage: '2020', Wine: 'A', Region: 'Piedmont', Country: 'Italy', MasterVarietal: 'Nebbiolo',
  Quantity: '1', Store: 'S', PurchaseDate: '2025-03-01', DeliveryDate: '2025-03-01', ConsumptionDate: '', ShortType: '', ...o });
const purchase = o => ({ iWine: '1', PurchaseDate: '2026-03-01', StoreName: 'S', Currency: 'SEK', ExchangeRate: '1', Price: '100', NativePriceCurrency: 'SEK', Quantity: '1', ...o });
const run = d => compute(prepare({ bottles: [], purchases: [], notes: [], ...d }), 2026);

test('csv: quotes, commas and line breaks inside fields', () =>
  assert.deepEqual(parseCsv('"a","b"\r\n"x ""y"", z","line1\nline2"\r\n').rows, [{ a: 'x "y", z', b: 'line1\nline2' }]));
test('numbers in Swedish and American formats', () =>
  assert.deepEqual(['107,31', '1695.5', '1.234,50', '1,234.50', ''].map(num), [107.31, 1695.5, 1234.5, 1234.5, 0]));
test('dates: ISO, American, European and 1900', () => {
  assert.deepEqual(dateParser([])('2026-01-02'), { y: 2026, m: 1, d: 2 });
  assert.deepEqual(dateParser(['3/4/2026'])('3/4/2026'), { y: 2026, m: 3, d: 4 });
  assert.deepEqual(dateParser(['3/4/2026', '25/4/2026'])('3/4/2026'), { y: 2026, m: 4, d: 3 });
  assert.equal(dateParser([])('1900-01-01'), null);
});
test('cellar: the balance adds up and undelivered bottles are not counted', () => {
  const c = run({ bottles: [bottle(), bottle({ BottleState: '-1' }), bottle({ DeliveryDate: '2026-02-01' }),
    bottle({ BottleState: '0', ShortType: 'Sold', ConsumptionDate: '2026-05-01' })] }).cellar;
  assert.deepEqual([c.start, c.added, c.removed, c.end], [2, 1, 1, 2]);
});
test('drinking: sold and gifted bottles do not count as drunk', () => {
  const s = run({ bottles: ['Drank', 'Sold', 'Gifted', 'Restaurant'].map(ShortType => bottle({ BottleState: '0', ShortType, ConsumptionDate: '2026-12-27' })) });
  assert.equal(s.drank, 2);
  assert.equal(s.weekdays[6], 2); // Sunday
});
test('purchases: restaurants are included once and price 0 does not affect the average', () => {
  const s = run({ purchases: [purchase({ Quantity: '2' }), purchase({ iWine: '2', StoreName: 'Restaurant', Price: '400' }), purchase({ iWine: '3', Price: '0' })],
    bottles: [bottle({ iWine: '2', Store: 'Restaurant', PurchaseDate: '2026-03-01', BottleState: '0', ShortType: 'Restaurant', ConsumptionDate: '2026-03-01' })] }).spend;
  assert.deepEqual([s.total, s.restaurant, s.average, s.unpriced], [600, 400, 200, 1]);
});
test('purchases: converted to the most used currency', () => {
  const s = run({ purchases: [purchase({ Quantity: '3', Price: '110', ExchangeRate: '11', NativePriceCurrency: 'EUR' }), purchase({ Price: '110' })] }).spend;
  assert.deepEqual([s.currency, s.total, s.converted], ['EUR', 40, true]);
});
test('purchases: regions and grapes are counted in bottles, not orders', () => {
  const s = run({ purchases: [purchase({ Quantity: '6', Region: 'Champagne', MasterVarietal: 'Champagne Blend' }),
    purchase({ Region: 'Piedmont', MasterVarietal: 'Nebbiolo' }), purchase({ Region: 'Unknown', Country: 'Italy', MasterVarietal: 'Nebbiolo' })] }).spend;
  assert.deepEqual(s.regions.map(r => [r.name, r.count]), [['Champagne', 6], ['Italy', 1], ['Piedmont', 1]]);
  assert.deepEqual(s.grapes.map(g => [g.name, g.count]), [['Champagne Blend', 6], ['Nebbiolo', 2]]);
});
test('years: the current year and five years back', () =>
  assert.deepEqual(selectableYears({ years: [2027, 2026, 2025, 2021, 2020] }, 2026), [2026, 2025, 2021]));
test('years: last year is opened until November, if it has data', () => {
  const years = [2027, 2026, 2024];
  assert.equal(defaultYear(years, new Date(2027, 0, 1)), 2026);
  assert.equal(defaultYear(years, new Date(2027, 9, 31, 23, 59)), 2026);
  assert.equal(defaultYear(years, new Date(2027, 10, 1)), 2027);
  assert.equal(defaultYear([2027, 2025], new Date(2027, 0, 1)), 2027); // nothing from last year
  assert.equal(defaultYear([2026, 2025], new Date(2027, 11, 1)), 2026); // nothing from this year yet
});
test('vintage 1001 is hidden and an empty account does not crash', () => {
  const s = run({ notes: [{ TastingDate: '2026-01-01', Rating: '95', Vintage: '1001', Wine: 'C', TastingNotes: '' }] });
  assert.equal(s.community.best.vintage, '');
  assert.equal(run({}).persona.type, 'patient');
});
const drunk = o => bottle({ BottleState: '0', ShortType: 'Drank', ConsumptionDate: '2026-06-01', ...o });
test('wait: longest time between purchase and opening', () => {
  const w = run({ bottles: [drunk({ PurchaseDate: '2019-06-01', Wine: 'Old' }), drunk({ PurchaseDate: '2026-05-31' }), drunk({ PurchaseDate: '2010-01-01', ShortType: 'Sold' })] }).wait;
  assert.deepEqual([w.wine, w.days, w.bought, w.average], ['Old', 2557, 2019, 1279]);
  assert.equal(run({ bottles: [drunk({ PurchaseDate: '2026-05-31' })] }).wait, null);
});
test('firsts: only regions and grapes never opened before, and none in the first year', () => {
  const old = drunk({ ConsumptionDate: '2024-01-01' }), fresh = drunk({ Region: 'Douro' });
  assert.deepEqual(run({ bottles: [old, drunk(), fresh] }).firsts, { regions: ['Douro'], grapes: [] });
  assert.equal(run({ bottles: [fresh] }).firsts, null);
  assert.equal(run({ bottles: [old, drunk()] }).firsts, null);
});
test('before: favorites from the previous year', () => {
  assert.deepEqual(run({ bottles: [drunk({ ConsumptionDate: '2025-02-01', Region: 'Rioja' }), drunk()] }).before, { year: 2025, region: 'Rioja', grape: 'Nebbiolo' });
  assert.equal(run({ bottles: [drunk()] }).before, null);
});
test('crowd: average gap ignores wines nobody else scored and needs three wines', () => {
  const note = (Rating, CScore, CNotes = '5') => ({ TastingDate: '2026-01-01', Rating, CScore, CNotes, Wine: Rating, Vintage: '2020' });
  const c = run({ notes: [note('90', '92,5'), note('88', '90'), note('91', '91'), note('99', '80', '1'), note('', '90')] }).crowd;
  assert.deepEqual([c.wines, c.gap, c.most.wine], [3, -1.5, '90']);
  assert.equal(run({ notes: [note('90', '92'), note('88', '90')] }).crowd, null);
});
test('demo data fills every card', () => {
  const s = compute(prepare(demoData(2026)), 2026);
  assert.ok(s.drank > 20 && s.cellar.end > 0 && s.spend.total > 0 && s.community.best && s.spend.regions.length === 3 && s.spend.grapes.length === 3);
  assert.ok(s.wait && s.firsts?.regions.length && s.firsts.grapes.length && s.before && s.crowd);
});
const toCsv = (rows, d = ',') => [Object.keys(rows[0]), ...rows.map(Object.values)].map(r => r.map(v => `"${v.replaceAll('"', '""')}"`).join(d)).join('\r\n') + '\r\n';
const latin1 = s => Uint8Array.from(s, c => c.charCodeAt(0));
test('files: tables are recognized by their columns and give the same data as the demo', () => {
  const demo = demoData(2026);
  assert.deepEqual(TABLES, Object.keys(demo));
  for (const t of TABLES) for (const bytes of [latin1(toCsv(demo[t])), new TextEncoder().encode('\ufeff' + toCsv(demo[t], ';')), latin1(toCsv(demo[t], '\t'))])
    assert.deepEqual(readExport(bytes), { table: t, rows: demo[t] });
});
test('files: a table without rows is accepted, other content is rejected', () => {
  const read = s => readExport(latin1(s));
  assert.deepEqual(read('"TastingDate","Rating","TastingNotes"\r\n'), { table: 'notes', rows: [] });
  assert.throws(() => read('You are currently not logged into CellarTracker.'), { reason: 'signedOut' });
  for (const s of ['', 'hello', '<html></html>', '"iWine","Wine"\r\n"1","A"']) assert.throws(() => read(s), { reason: 'unknown' });
});
test('languages: every file has the same keys as English', () => {
  const shape = (o, path = '') => Object.entries(o).flatMap(([k, v]) => (['regionNames', 'grapeNames'].includes(k) ? []
    : v && typeof v === 'object' ? [`${path}${k}:${Array.isArray(v) ? v.length : ''}`, ...shape(v, `${path}${k}.`)] : `${path}${k}:${typeof v}`)).sort();
  for (const lang of Object.values(LANGUAGES)) assert.deepEqual(shape(lang), shape(LANGUAGES.en));
});
test('languages: English is the default and the fallback for unknown choices', () => {
  assert.equal(DEFAULT, 'en');
  for (const v of [null, 'xx', 'constructor']) assert.equal(setLanguage(v), 'en');
  setLanguage('sv');
  assert.equal(L.name, 'Svenska');
  assert.match(money(25343, 'SEK'), /^25\s300\skr$/);
  setLanguage('en');
  for (const kronor of ['SEK', 'NOK', 'DKK']) assert.equal(money(25343, kronor), '25,300\u00a0kr');
  assert.equal(money(25343, 'USD'), '$25,300');
  assert.equal(money(345, 'EUR'), '€345');
});
test('durations use the largest sensible unit', () => {
  setLanguage('en');
  assert.deepEqual([2557, 366, 120, 1, 0].map(d => duration(d).join(' ')), ['7 years', '1 year', '4 months', '1 day', '0 days']);
  setLanguage('sv');
  assert.equal(duration(912).join(' '), '2,5 år');
  setLanguage('en');
});
test('languages: index.html has the same English text as the language file', async () => {
  const html = await (await import('node:fs/promises')).readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  const { page, brand } = LANGUAGES.en;
  for (const [, key, text] of html.matchAll(/data-t="(\w+)">([^<]*)</g)) assert.equal(text, key === 'brand' ? brand : page[key]);
  for (const [, key, text] of html.matchAll(/data-t-label="(\w+)" aria-label="([^"]*)"/g)) assert.equal(text, page[key]);
});
test('usage events: only the fixed values are accepted', async () => {
  const { default: worker, isAllowed, EVENTS } = await import('../src/worker.js');
  const { place } = await import('../public/js/track.js');
  const ok = { event: 'error', detail: 'login', language: 'en' };
  const { failure, LoginError } = await import('../public/js/cellartracker.js');
  const { elapsed } = await import('../public/js/track.js');
  const reasons = [new LoginError(), new TypeError(), new DOMException('', 'TimeoutError'), new Error()].map(failure);
  assert.deepEqual(reasons, ['login', 'fetch-network', 'fetch-timeout', 'fetch-other']);
  assert.deepEqual([4999, 5000, 15000, 30000].map(elapsed), EVENTS.fetched);
  for (const detail of [...reasons, 'fetch-status', ...Object.keys(LANGUAGES.en.errors).filter(k => k !== 'fetch')]) assert.ok(isAllowed({ ...ok, detail }), detail);
  assert.deepEqual(EVENTS.language, Object.keys(LANGUAGES));
  const source = await (await import('node:fs/promises')).readFile(new URL('../public/js/cards.js', import.meta.url), 'utf8');
  assert.deepEqual([...source.matchAll(/cards\.push\(\{ (?:id: '(\w+)')?/g)].map(m => m[1]), EVENTS.card);
  assert.ok(isAllowed({ event: 'crash', detail: place('Error: secret\n at f (https://x.dev/js/cards.js:12:3)'), language: 'sv' }));
  assert.equal(place(undefined), 'unknown');
  for (const bad of [{ detail: 'my password' }, { detail: ['login'] }, { event: 'constructor' }, { language: 'xx' }, { event: 'crash', detail: 'Barolo 2016' }]) {
    assert.ok(!isAllowed({ ...ok, ...bad }));
  }
  const saved = [], env = { USAGE: { writeDataPoint: p => saved.push(p) } };
  const send = (body, site = 'same-origin') => worker.fetch(new Request('https://x.dev/event', { method: 'POST', body, headers: { 'Sec-Fetch-Site': site, 'Content-Length': String(body.length) } }), env);
  assert.equal((await send(JSON.stringify(ok))).status, 204);
  assert.equal((await send(JSON.stringify(ok), 'cross-site')).status, 403);
  for (const body of ['', 'null', '{}', 'x']) assert.equal((await send(body)).status, 400);
  assert.equal((await send('x'.repeat(201))).status, 413);
  assert.deepEqual(saved, [{ indexes: ['error'], blobs: ['error', 'login', 'en'] }]);
});
test('credentials: encoded as Windows-1252, with reserved characters escaped', () => {
  assert.equal(encodeParam('åäöÅé€'), '%E5%E4%F6%C5%E9%80');
  assert.equal(encodeParam('a\u030a'), '%E5'); // decomposed å
  const ascii = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('');
  assert.equal(new URLSearchParams(`p=${encodeParam(ascii)}&x=1`).get('p'), ascii);
  assert.equal(encodeParam('ł😀'), '%C5%82%F0%9F%98%80'); // not in Windows-1252
});
