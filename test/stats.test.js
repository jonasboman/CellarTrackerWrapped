import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCsv, num, dateParser } from '../public/js/csv.js';
import { prepare, compute, selectableYears } from '../public/js/stats.js';
import { demoData } from '../public/js/demo.js';
import { LANGUAGES, DEFAULT, setLanguage, L, money } from '../public/js/i18n.js';

const bottle = o => ({ BottleState: '1', iWine: '1', Vintage: '2020', Wine: 'A', Region: 'Piedmont', Country: 'Italy', MasterVarietal: 'Nebbiolo',
  Quantity: '1', Store: 'S', PurchaseDate: '2025-03-01', DeliveryDate: '2025-03-01', ConsumptionDate: '', ShortType: '', ...o });
const purchase = o => ({ iWine: '1', PurchaseDate: '2026-03-01', StoreName: 'S', Currency: 'SEK', ExchangeRate: '1', Price: '100', NativePriceCurrency: 'SEK', Quantity: '1', ...o });
const run = d => compute(prepare({ bottles: [], purchases: [], notes: [], ...d }), 2026);

test('csv: citattecken, komma och radbrytning i fält', () =>
  assert.deepEqual(parseCsv('"a","b"\r\n"x ""y"", z","rad1\nrad2"\r\n'), [{ a: 'x "y", z', b: 'rad1\nrad2' }]));
test('tal med svenskt och amerikanskt format', () =>
  assert.deepEqual(['107,31', '1695.5', '1.234,50', '1,234.50', ''].map(num), [107.31, 1695.5, 1234.5, 1234.5, 0]));
test('datum: ISO, amerikanskt, europeiskt och 1900', () => {
  assert.deepEqual(dateParser([])('2026-01-02'), { y: 2026, m: 1, d: 2 });
  assert.deepEqual(dateParser(['3/4/2026'])('3/4/2026'), { y: 2026, m: 3, d: 4 });
  assert.deepEqual(dateParser(['3/4/2026', '25/4/2026'])('3/4/2026'), { y: 2026, m: 4, d: 3 });
  assert.equal(dateParser([])('1900-01-01'), null);
});
test('innehav: saldot går ihop och olevererat räknas inte', () => {
  const c = run({ bottles: [bottle(), bottle({ BottleState: '-1' }), bottle({ DeliveryDate: '2026-02-01' }),
    bottle({ BottleState: '0', ShortType: 'Sold', ConsumptionDate: '2026-05-01' })] }).cellar;
  assert.deepEqual([c.start, c.added, c.removed, c.end], [2, 1, 1, 2]);
});
test('konsumtion: sålt och bortgivet är inte drucket', () => {
  const s = run({ bottles: ['Drank', 'Sold', 'Gifted', 'Restaurant'].map(ShortType => bottle({ BottleState: '0', ShortType, ConsumptionDate: '2026-12-27' })) });
  assert.equal(s.drank, 2);
  assert.equal(s.weekdays[6], 2); // söndag
});
test('inköp: restaurang ingår en gång och pris 0 påverkar inte snittet', () => {
  const s = run({ purchases: [purchase({ Quantity: '2' }), purchase({ iWine: '2', StoreName: 'Restaurant', Price: '400' }), purchase({ iWine: '3', Price: '0' })],
    bottles: [bottle({ iWine: '2', Store: 'Restaurant', PurchaseDate: '2026-03-01', BottleState: '0', ShortType: 'Restaurant', ConsumptionDate: '2026-03-01' })] }).spend;
  assert.deepEqual([s.total, s.restaurant, s.average, s.unpriced], [600, 400, 200, 1]);
});
test('inköp: räknas om till den mest använda valutan', () => {
  const s = run({ purchases: [purchase({ Quantity: '3', Price: '110', ExchangeRate: '11', NativePriceCurrency: 'EUR' }), purchase({ Price: '110' })] }).spend;
  assert.deepEqual([s.currency, s.total, s.converted], ['EUR', 40, true]);
});
test('inköp: regioner och druvor räknas i flaskor, inte köp', () => {
  const s = run({ purchases: [purchase({ Quantity: '6', Region: 'Champagne', MasterVarietal: 'Champagne Blend' }),
    purchase({ Region: 'Piedmont', MasterVarietal: 'Nebbiolo' }), purchase({ Region: 'Unknown', Country: 'Italy', MasterVarietal: 'Nebbiolo' })] }).spend;
  assert.deepEqual(s.regions.map(r => [r.name, r.count]), [['Champagne', 6], ['Italy', 1], ['Piedmont', 1]]);
  assert.deepEqual(s.grapes.map(g => [g.name, g.count]), [['Champagne Blend', 6], ['Nebbiolo', 2]]);
});
test('årsval: innevarande år och fyra år tillbaka', () =>
  assert.deepEqual(selectableYears({ years: [2027, 2026, 2025, 2022, 2021] }, 2026), [2026, 2025, 2022]));
test('årgång 1001 visas inte, och tomt konto kraschar inte', () => {
  const s = run({ notes: [{ TastingDate: '2026-01-01', Rating: '95', Vintage: '1001', Wine: 'C', TastingNotes: '' }] });
  assert.equal(s.community.best.vintage, '');
  assert.equal(run({}).persona.type, 'patient');
});
test('demodata ger innehåll till alla kort', () => {
  const s = compute(prepare(demoData(2026)), 2026);
  assert.ok(s.drank > 20 && s.cellar.end > 0 && s.spend.total > 0 && s.community.best && s.spend.regions.length === 3 && s.spend.grapes.length === 3);
});
test('språk: alla språkfiler har samma nycklar som engelskan', () => {
  const shape = (o, path = '') => Object.entries(o).flatMap(([k, v]) => (['regionNames', 'grapeNames'].includes(k) ? []
    : v && typeof v === 'object' ? [`${path}${k}:${Array.isArray(v) ? v.length : ''}`, ...shape(v, `${path}${k}.`)] : `${path}${k}:${typeof v}`)).sort();
  for (const lang of Object.values(LANGUAGES)) assert.deepEqual(shape(lang), shape(LANGUAGES.en));
});
test('språk: engelska är standard och okända val faller tillbaka dit', () => {
  assert.equal(DEFAULT, 'en');
  for (const v of [null, 'xx', 'constructor']) assert.equal(setLanguage(v), 'en');
  setLanguage('sv');
  assert.equal(L.name, 'Svenska');
  assert.match(money(25343, 'SEK'), /^25\s300\skr$/);
  setLanguage('en');
  assert.match(money(25343, 'SEK'), /25,300/);
});
test('språk: index.html har samma engelska text som språkfilen', async () => {
  const html = await (await import('node:fs/promises')).readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  const { page, brand } = LANGUAGES.en;
  for (const [, key, text] of html.matchAll(/data-t="(\w+)">([^<]*)</g)) assert.equal(text, key === 'brand' ? brand : page[key]);
  for (const [, key, text] of html.matchAll(/data-t-label="(\w+)" aria-label="([^"]*)"/g)) assert.equal(text, page[key]);
});
