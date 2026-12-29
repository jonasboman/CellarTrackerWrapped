import { num, dateParser } from './csv.js';

const DRANK = new Set(['Drank', 'Drank friend', 'Restaurant', 'Tasted']);
const isRestaurant = s => /restaurant/i.test(s || '');
const known = v => v && v !== 'Unknown';
const sum = (list, f) => list.reduce((a, x) => a + f(x), 0);

function top(list, key, n = 5) {
  const counts = new Map();
  for (const x of list) { const k = key(x); if (known(k)) counts.set(k, (counts.get(k) || 0) + x.qty); }
  return [...counts].map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, n);
}

export function prepare({ bottles, purchases, notes }) {
  const bDate = dateParser(bottles.flatMap(b => [b.PurchaseDate, b.DeliveryDate, b.ConsumptionDate]));
  const pDate = dateParser(purchases.map(p => p.PurchaseDate));
  const nDate = dateParser(notes.map(n => n.TastingDate));
  const data = {
    bottles: bottles.map(b => {
      const bought = bDate(b.PurchaseDate);
      return { ...b, qty: num(b.Quantity) || 1, bought, arrived: bDate(b.DeliveryDate) || bought,
        gone: b.BottleState === '0' ? bDate(b.ConsumptionDate) : null };
    }),
    purchases: purchases.map(p => ({ ...p, qty: num(p.Quantity), price: num(p.Price), rate: num(p.ExchangeRate) || 1, bought: pDate(p.PurchaseDate) })),
    notes: notes.map(n => ({ ...n, rating: num(n.Rating), tasted: nDate(n.TastingDate) })),
  };
  const years = new Set();
  for (const b of data.bottles) { if (b.bought) years.add(b.bought.y); if (b.gone) years.add(b.gone.y); }
  for (const n of data.notes) if (n.tasted) years.add(n.tasted.y);
  data.years = [...years].sort((a, b) => b - a);
  return data;
}

// The current year and up to five years back.
export const selectableYears = (data, thisYear) => data.years.filter(y => y <= thisYear && y >= thisYear - 5);

// The year to look back on: last year until November, then the current one.
export const wrappedYear = now => now.getFullYear() - (now.getMonth() < 10 ? 1 : 0);
// Without data for that year, the latest year is opened instead.
export const defaultYear = (years, now) => (years.includes(wrappedYear(now)) ? wrappedYear(now) : years[0]);

export function compute(data, year) {
  return {
    year,
    cellar: cellar(data, year),
    spend: spend(data, year),
    ...consumption(data, year),
    wait: wait(data, year),
    firsts: firsts(data, year),
    before: before(data, year),
    community: community(data, year),
    crowd: crowd(data, year),
    get persona() { return persona(this); },
  };
}

function cellar({ bottles, years }, year) {
  // Bottles removed on an unknown date cannot be placed in the history.
  const real = bottles.filter(b => b.BottleState !== '-1' && (b.BottleState !== '0' || b.gone));
  const at = y => sum(real.filter(b => (!b.arrived || b.arrived.y <= y) && !(b.gone && b.gone.y <= y)), b => b.qty);
  const start = at(year - 1), end = at(year);
  const added = sum(real.filter(b => b.arrived?.y === year), b => b.qty);
  const first = Math.max(Math.min(...years), year - 7);
  const history = [];
  for (let y = first; y <= year; y++) history.push({ year: y, count: at(y) });
  return { start, end, change: end - start, added, removed: start + added - end, history };
}

function spend({ bottles, purchases }, year) {
  const mine = purchases.filter(p => p.bought?.y === year);
  const base = mine[0]?.Currency || purchases[0]?.Currency || 'SEK';
  // Currency is always the account's currency; NativePriceCurrency is the one the purchase was made in.
  const byCurrency = top(mine, p => p.NativePriceCurrency, 1)[0]?.name || base;
  const rate = byCurrency === base ? 1 : mine.find(p => p.NativePriceCurrency === byCurrency).rate;
  const total = sum(mine, p => p.qty * p.price) / rate;
  const priced = mine.filter(p => p.price > 0);
  const pricedQty = sum(priced, p => p.qty);

  // Restaurant bottles are already among the purchases; this only extracts their share.
  const key = (wine, d, store) => `${wine}|${d?.y}-${d?.m}-${d?.d}|${store}`;
  const price = new Map(mine.map(p => [key(p.iWine, p.bought, p.StoreName), p.price]));
  const eaten = bottles.filter(b => b.bought?.y === year && (b.ShortType === 'Restaurant' || isRestaurant(b.Store)));
  return {
    regions: top(mine, region, 3), grapes: top(mine, p => p.MasterVarietal, 3),
    currency: byCurrency, total, bottles: sum(mine, p => p.qty), average: pricedQty ? total / pricedQty : 0,
    unpriced: sum(mine, p => p.qty) - pricedQty,
    restaurant: sum(eaten, b => b.qty * (price.get(key(b.iWine, b.bought, b.Store)) || 0)) / rate,
    converted: mine.some(p => p.NativePriceCurrency !== byCurrency),
  };
}

const region = x => (known(x.Region) ? x.Region : x.Country);

const drankWhen = ({ bottles }, test) => bottles.filter(b => b.gone && test(b.gone.y) && DRANK.has(b.ShortType));
const day = d => Date.UTC(d.y, d.m - 1, d.d) / 864e5;

// The bottle that waited longest between purchase and opening.
function wait(data, year) {
  const waited = drankWhen(data, y => y === year).filter(b => b.bought).map(b => ({ b, days: day(b.gone) - day(b.bought) })).filter(w => w.days >= 0);
  if (!waited.length) return null;
  const { b, days } = waited.reduce((a, w) => (w.days > a.days ? w : a));
  if (days < 90) return null; // too short to be worth a card
  return { vintage: vintage(b.Vintage), wine: b.Wine, days, bought: b.bought.y, average: sum(waited, w => w.days * w.b.qty) / sum(waited, w => w.b.qty) };
}

// Regions and grapes that don't appear among bottles opened in earlier years.
function firsts(data, year) {
  const now = drankWhen(data, y => y === year), earlier = drankWhen(data, y => y < year);
  if (!earlier.length) return null; // everything would be new in the first year
  const fresh = key => { const seen = new Set(earlier.map(key)); return top(now.filter(b => !seen.has(key(b))), key, Infinity).map(x => x.name); };
  const regions = fresh(region), grapes = fresh(b => b.MasterVarietal);
  return regions.length + grapes.length ? { regions, grapes } : null;
}

// Last year's favorites, for comparison.
function before(data, year) {
  const last = consumption(data, year - 1);
  return last.regions[0] && last.grapes[0] ? { year: year - 1, region: last.regions[0].name, grape: last.grapes[0].name } : null;
}

function consumption(data, year) {
  const drank = drankWhen(data, y => y === year);
  const weekdays = Array(7).fill(0), months = Array(12).fill(0);
  for (const b of drank) {
    weekdays[(new Date(b.gone.y, b.gone.m - 1, b.gone.d).getDay() + 6) % 7] += b.qty; // Monday = 0
    months[b.gone.m - 1] += b.qty;
  }
  return {
    drank: sum(drank, b => b.qty), regions: top(drank, region), grapes: top(drank, b => b.MasterVarietal),
    regionCount: new Set(drank.map(region).filter(known)).size, weekdays, months,
  };
}

function community({ notes }, year) {
  const mine = notes.filter(n => n.tasted?.y === year);
  const rated = mine.filter(n => n.rating > 0).sort((a, b) => b.rating - a.rating);
  const best = rated[0];
  return {
    notes: mine.length, written: mine.filter(n => n.TastingNotes?.trim()).length,
    best: best && { vintage: vintage(best.Vintage), wine: best.Wine, rating: best.rating, crowd: num(best.CScore),
      others: num(best.CNotes) > 1, quote: best.TastingNotes?.trim() || '', tied: rated.filter(n => n.rating === best.rating).length - 1 },
  };
}

// How your scores compare with the community's, for wines that others have scored too.
function crowd({ notes }, year) {
  const both = notes.filter(n => n.tasted?.y === year && n.rating > 0 && num(n.CScore) > 0 && num(n.CNotes) > 1).map(n => ({ n, gap: n.rating - num(n.CScore) }));
  if (both.length < 3) return null; // too few to say anything
  const { n } = both.reduce((a, x) => (Math.abs(x.gap) > Math.abs(a.gap) ? x : a));
  return { wines: both.length, gap: Math.round(10 * sum(both, x => x.gap) / both.length) / 10,
    most: { vintage: vintage(n.Vintage), wine: n.Wine, rating: n.rating, crowd: num(n.CScore) } };
}

function persona({ drank, grapes, regions, regionCount, cellar: c }) {
  if (c.added - c.removed >= 12 && c.added >= 1.6 * c.removed) return { type: 'collector' };
  if (!drank) return { type: 'patient' };
  const [g] = grapes, [r] = regions;
  if (g && g.count / drank >= 0.25 && !/blend/i.test(g.name)) return { type: 'grape', name: g.name };
  if (r && r.count / drank >= 0.35) return { type: 'region', name: r.name };
  if (drank >= 8 && regionCount / drank >= 0.4) return { type: 'explorer' };
  return { type: 'bonvivant' };
}

// CellarTracker uses 1001 for non-vintage wines.
const vintage = v => (num(v) > 1700 ? String(num(v)) : '');
