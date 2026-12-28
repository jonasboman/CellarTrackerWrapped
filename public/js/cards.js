import * as t from './text.js';

// Allt innehåll sätts som text, aldrig som HTML, eftersom vinnamn och noter kommer utifrån.
const SVG = new Set(['svg', 'path', 'rect', 'text', 'g', 'line', 'title']);
export function h(tag, attrs = {}, ...children) {
  const el = SVG.has(tag) ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== false && v != null) el.setAttribute(k, v === true ? '' : v);
  el.append(...children.flat().filter(c => c != null && c !== false));
  return el;
}

// Liggande flaska. Hela längden är proportionell mot värdet; halsen krymper med korta staplar.
export function bottlePath(L, H) {
  const s = Math.min(26, L * 0.22), neck = Math.min(34, L * 0.24), b = L - s - neck, r = Math.min(5, b / 3), a = H * 0.31, z = H - a;
  return `M${r},0H${b}C${b + s * 0.55},0 ${b + s * 0.5},${a} ${b + s},${a}H${L}V${z}H${b + s}C${b + s * 0.5},${z} ${b + s * 0.55},${H} ${b},${H}H${r}Q0,${H} 0,${H - r}V${r}Q0,0 ${r},0Z`;
}

function bottleBars(items, label) {
  const max = items[0].count;
  return h('ol', { class: 'bars' }, items.map((x, i) => {
    const L = Math.max(12, 300 * x.count / max);
    return h('li', { class: i ? '' : 'lead', style: `--i:${i}` },
      h('div', { class: 'bar-label' }, h('span', {}, label(x.name)), h('b', {}, t.n(x.count))),
      h('svg', { viewBox: '0 0 300 24', 'aria-hidden': 'true' }, h('path', { d: bottlePath(L, 24) })));
  }));
}

function columns(values, labels, lead, describe, valueLabels = [lead]) {
  const W = 320, H = 170, max = Math.max(...values, 1), step = W / values.length, w = Math.min(28, step - 6);
  return h('svg', { class: 'columns', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': values.map((v, i) => describe(i, v)).join(', ') },
    values.map((v, i) => {
      const height = v ? Math.max(3, 122 * v / max) : 0, x = i * step + (step - w) / 2, y = 146 - height, r = Math.min(4, height);
      return h('g', { class: i === lead ? 'lead' : '', style: `--i:${i}` },
        h('title', {}, describe(i, v)),
        h('rect', { class: 'hit', x: i * step, y: 0, width: step, height: H }),
        h('path', { d: `M${x},146V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V146Z` }),
        valueLabels.includes(i) && h('text', { class: 'value', x: x + w / 2, y: y - 7 }, t.n(v)),
        h('text', { x: x + w / 2, y: 164 }, labels[i]));
    }),
    h('line', { x1: 0, x2: W, y1: 146.5, y2: 146.5 }));
}

const figure = (value, label) => h('div', { class: 'figure' }, h('dt', {}, label), h('dd', {}, value));
const wine = w => [w.vintage, w.wine].filter(Boolean).join(' ');
const card = (theme, chapter, ...content) => h('section', { class: `card ${theme}` }, chapter && h('p', { class: 'chapter' }, chapter), ...content);
const hero = (value, unit) => h('p', { class: 'hero' }, h('strong', {}, value), unit && h('span', {}, unit));

export function buildCards(s, { showSpend, demo }) {
  const cards = [];
  cards.push({ name: 'Start', el: card('wine intro', null,
    h('svg', { class: 'rack', viewBox: '0 0 300 150', 'aria-hidden': 'true' },
      [[0, 0, 300], [34, 42, 236], [0, 84, 268], [58, 126, 190]].map(([x, y, L], i) => h('path', { style: `--i:${i}`, transform: `translate(${x} ${y})`, d: bottlePath(L, 24) }))),
    h('h2', {}, `Ditt vinår ${s.year}`),
    h('p', { class: 'lede' }, 'Det du köpte, det du drack och det som ligger kvar och väntar.'),
    demo && h('p', { class: 'note' }, 'Exempel med påhittade siffror')) });

  const c = s.cellar, direction = c.change < 0 ? 'Källaren krympte' : c.change > 0 ? 'Källaren växte' : 'Källaren stod still';
  cards.push({ name: 'Innehav', el: card('night', 'Innehav', h('h2', {}, direction),
    hero(`${c.change > 0 ? '+' : c.change < 0 ? '−' : ''}${t.n(Math.abs(c.change))}`, Math.abs(c.change) === 1 ? 'flaska' : 'flaskor'),
    columns(c.history.map(x => x.count), c.history.map(x => `${x.year}`), c.history.length - 1, (i, v) => `${c.history[i].year}: ${t.bottles(v)}`,
      [c.history.length - 2, c.history.length - 1]),
    h('dl', { class: 'figures' }, figure(t.n(c.added), 'in i källaren'), figure(t.n(c.removed), 'ut ur källaren'), figure(t.n(c.end), 'ligger kvar')),
    h('p', { class: 'note' }, 'Ut räknar allt som lämnat källaren, även sålt och bortgivet.')) });

  const p = s.spend;
  if (showSpend && p.bottles) cards.push({ name: 'Inköp', el: card('wine', 'Inköp', h('h2', {}, 'Så mycket kostade vinåret'),
    hero(t.money(p.total, p.currency)),
    h('dl', { class: 'figures' }, figure(t.n(p.bottles), p.bottles === 1 ? 'flaska köpt' : 'flaskor köpta'), figure(t.money(p.average, p.currency), 'i snitt per flaska'),
      figure(t.money(p.restaurant, p.currency), 'på restaurang')),
    h('p', { class: 'note' }, [p.converted && 'Köp i andra valutor är omräknade med CellarTrackers kurs.',
      p.unpriced && `${t.bottles(p.unpriced)} utan pris ingår inte i summan.`, 'Beloppet delas inte om du inte väljer det.'].filter(Boolean).join(' '))) });

  if (p.regions[0] || p.grapes[0]) {
    const [r] = p.regions, [g] = p.grapes;
    cards.push({ name: 'Inköpsfavoriter', el: card('cream', 'Inköp', h('h2', {}, r ? `Mest köpt: ${t.region(r.name)}` : `Mest köpt: ${t.grape(g.name)}`),
      r && h('div', { class: 'group' }, h('h3', {}, 'Regioner'), bottleBars(p.regions, t.region)),
      g && h('div', { class: 'group' }, h('h3', {}, 'Druvor och blends'), bottleBars(p.grapes, t.grape)),
      h('p', { class: 'note' }, 'Antal köpta flaskor.')) });
  }

  if (s.drank) {
    const [r] = s.regions, [g] = s.grapes, share = x => `${Math.round(100 * x.count / s.drank)} %`;
    if (r) cards.push({ name: 'Region', el: card('night', 'Konsumtion', h('h2', {}, `${t.region(r.name)} i glaset`),
      h('p', { class: 'lede' }, `Du drack ${t.bottles(s.drank)} ${s.year}. ${share(r)} kom från ${t.region(r.name)}.`), bottleBars(s.regions, t.region)) });
    if (g) cards.push({ name: 'Druva', el: card('wine', 'Konsumtion', h('h2', {}, `Årets druva: ${t.grape(g.name)}`),
      h('p', { class: 'lede' }, `${t.bottles(g.count)}, alltså ${share(g)} av allt du drack.`), bottleBars(s.grapes, t.grape)) });
    const day = s.weekdays.indexOf(Math.max(...s.weekdays)), month = s.months.indexOf(Math.max(...s.months));
    cards.push({ name: 'Rytm', el: card('cream', 'Konsumtion', h('h2', {}, `Du är en ${t.WEEKDAYS[day]}smänniska`),
      h('p', { class: 'lede' }, `Så många flaskor öppnade du per veckodag. Flest blev det i ${t.MONTHS[month]}: ${t.bottles(s.months[month])}.`),
      columns(s.weekdays, ['Mån', 'Tis', 'Ons', 'Tor', 'Fre', 'Lör', 'Sön'], day, (i, v) => `${t.WEEKDAYS[i]}: ${t.bottles(v)}`)) });
  }

  const m = s.community, b = m.best;
  cards.push({ name: 'Community', el: m.notes
    ? card('night', 'Community', h('h2', {}, `Du skrev ${t.n(m.notes)} ${m.notes === 1 ? 'vinnot' : 'vinnoter'}`),
      b ? h('div', { class: 'best' }, h('p', { class: 'score' }, t.dec(b.rating)),
        h('div', {}, h('p', {}, 'Högst betyg fick'), h('h3', {}, wine(b)), b.others && b.crowd > 0 && h('p', { class: 'note' }, `Communityns snitt: ${t.dec(b.crowd)}`)))
        : h('p', { class: 'lede' }, `Du satte inga betyg ${s.year}, men orden räknas också.`),
      b?.quote && h('blockquote', {}, b.quote.length > 180 ? `${b.quote.slice(0, 180).replace(/\s+\S*$/, '')} …` : b.quote),
      b?.tied > 0 && h('p', { class: 'note' }, `${t.n(b.tied)} till fick samma betyg.`))
    : card('night', 'Community', h('h2', {}, `Inga vinnoter ${s.year}`), h('p', { class: 'lede' }, 'Skriv ner vad du tycker om nästa flaska, så finns den med nästa år.')) });

  const [title, why] = t.persona(s.persona);
  const share = h('section', { class: 'card wine share' }, h('p', { class: 'chapter' }, `Ditt vinår ${s.year}`), h('h2', {}, title), h('p', { class: 'lede' }, why),
    h('dl', { class: 'summary' }, summaryRows(s).map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v)))),
    showSpend && p.bottles > 0 && h('label', { class: 'check' }, h('input', { type: 'checkbox', id: 'share-spend' }), 'Ta med vad vinet kostade'),
    h('div', { class: 'actions' }, h('button', { class: 'primary', id: 'save', type: 'button' }, 'Spara bild'), h('button', { class: 'quiet', id: 'restart', type: 'button' }, 'Börja om')));
  cards.push({ name: 'Sammanfattning', el: share });
  return cards;
}

export function summaryRows(s, withSpend = false) {
  return [
    ['Drack', t.bottles(s.drank)],
    s.regions[0] && ['Favoritregion', t.region(s.regions[0].name)],
    s.grapes[0] && ['Favoritdruva', t.grape(s.grapes[0].name)],
    ['I källaren', t.bottles(s.cellar.end)],
    ['Vinnoter', t.n(s.community.notes)],
    withSpend && ['Köpte för', t.money(s.spend.total, s.spend.currency)],
  ].filter(Boolean);
}
