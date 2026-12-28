import * as t from './i18n.js';

// All content is set as text, never as HTML, because wine names and notes come from outside.
const SVG = new Set(['svg', 'path', 'rect', 'text', 'g', 'line', 'title']);
export function h(tag, attrs = {}, ...children) {
  const el = SVG.has(tag) ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== false && v != null) el.setAttribute(k, v === true ? '' : v);
  el.append(...children.flat().filter(c => c != null && c !== false));
  return el;
}

// A bottle lying down. Its full length is proportional to the value; the neck shrinks for short bars.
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
const chips = (names, label) => names.length > 0 && h('ul', { class: 'chips' }, names.slice(0, 5).map(x => h('li', {}, label(x))),
  names.length > 5 && h('li', { class: 'more' }, t.L.firsts.more(t.n(names.length - 5))));
const hero = (value, unit) => h('p', { class: 'hero' }, h('strong', { class: value.length > 9 && 'long' }, value), unit && h('span', {}, unit));

export function buildCards(s, { showSpend, demo }) {
  const { L } = t, cards = [];
  cards.push({ id: 'intro', name: L.intro.name, el: card('wine intro', null,
    h('svg', { class: 'rack', viewBox: '0 0 300 150', 'aria-hidden': 'true' },
      [[0, 0, 300], [34, 42, 236], [0, 84, 268], [58, 126, 190]].map(([x, y, len], i) => h('path', { style: `--i:${i}`, transform: `translate(${x} ${y})`, d: bottlePath(len, 24) }))),
    h('h2', {}, L.intro.title(s.year)), h('p', { class: 'lede' }, L.intro.lede), demo && h('p', { class: 'note' }, L.intro.demo)) });

  const c = s.cellar, last = c.history.length - 1;
  cards.push({ id: 'cellar', name: L.chapters.cellar, el: card('night', L.chapters.cellar, h('h2', {}, c.change < 0 ? L.cellar.shrank : c.change > 0 ? L.cellar.grew : L.cellar.same),
    hero(`${c.change > 0 ? '+' : c.change < 0 ? '−' : ''}${t.n(Math.abs(c.change))}`, L.bottleUnit(Math.abs(c.change))),
    columns(c.history.map(x => x.count), c.history.map(x => `${x.year}`), last, (i, v) => `${c.history[i].year}: ${t.bottles(v)}`, [last - 1, last]),
    h('dl', { class: 'figures' }, figure(t.n(c.added), L.cellar.added), figure(t.n(c.removed), L.cellar.removed), figure(t.n(c.end), L.cellar.left)),
    h('p', { class: 'note' }, L.cellar.note)) });

  const p = s.spend;
  if (showSpend && p.bottles) cards.push({ id: 'spend', name: L.chapters.purchases, el: card('wine', L.chapters.purchases, h('h2', {}, L.spend.title),
    hero(t.money(p.total, p.currency)),
    h('dl', { class: 'figures' }, figure(t.n(p.bottles), L.spend.bought(p.bottles)), figure(t.money(p.average, p.currency), L.spend.average),
      figure(t.money(p.restaurant, p.currency), L.spend.restaurant)),
    h('p', { class: 'note' }, [p.converted && L.spend.converted, p.unpriced && L.spend.unpriced(t.n(p.unpriced), p.unpriced), L.spend.privacy].filter(Boolean).join(' '))) });

  if (p.regions[0] || p.grapes[0]) {
    const [r] = p.regions, [g] = p.grapes;
    cards.push({ id: 'favorites', name: L.favorites.name, el: card('cream', L.chapters.purchases, h('h2', {}, L.favorites.title(r ? t.region(r.name) : t.grape(g.name))),
      r && h('div', { class: 'group' }, h('h3', {}, L.favorites.regions), bottleBars(p.regions, t.region)),
      g && h('div', { class: 'group' }, h('h3', {}, L.favorites.grapes), bottleBars(p.grapes, t.grape)),
      h('p', { class: 'note' }, L.favorites.note)) });
  }

  if (s.drank) {
    const [r] = s.regions, [g] = s.grapes, share = x => t.percent(x.count / s.drank);
    if (r) cards.push({ id: 'regions', name: L.regions.name, el: card('night', L.chapters.drinking, h('h2', {}, L.regions.title(t.region(r.name))),
      h('p', { class: 'lede' }, L.regions.lede(t.bottles(s.drank), s.year, share(r), t.region(r.name))), bottleBars(s.regions, t.region)) });
    if (g) cards.push({ id: 'grapes', name: L.grapes.name, el: card('wine', L.chapters.drinking, h('h2', {}, L.grapes.title(t.grape(g.name))),
      h('p', { class: 'lede' }, L.grapes.lede(t.bottles(g.count), share(g))), bottleBars(s.grapes, t.grape)) });

    const f = s.firsts;
    if (f) cards.push({ id: 'firsts', name: L.firsts.name, el: card('cream', L.chapters.drinking, h('h2', {}, L.firsts.title),
      h('p', { class: 'lede' }, L.firsts.lede(s.year, f.regions.length, f.grapes.length)),
      f.regions.length > 0 && h('div', { class: 'group' }, h('h3', {}, L.favorites.regions), chips(f.regions, t.region)),
      f.grapes.length > 0 && h('div', { class: 'group' }, h('h3', {}, L.favorites.grapes), chips(f.grapes, t.grape)),
      h('p', { class: 'note' }, L.firsts.note)) });

    const w = s.wait;
    if (w) cards.push({ id: 'wait', name: L.wait.name, el: card('night', L.chapters.drinking, h('h2', {}, L.wait.title), hero(...t.duration(w.days)),
      h('h3', { class: 'wine-name' }, wine(w)), h('p', { class: 'lede' }, L.wait.lede(w.bought)), h('p', { class: 'note' }, L.wait.average(t.duration(w.average).join(' ')))) });

    const past = s.before;
    if (past && r && g) {
      const same = past.region === r.name && past.grape === g.name;
      const pair = (label, then, now) => h('div', { class: 'group' }, h('h3', {}, label),
        h('dl', { class: 'versus' }, h('div', {}, h('dt', {}, String(past.year)), h('dd', {}, then)), h('div', { class: 'now' }, h('dt', {}, String(s.year)), h('dd', {}, now))));
      cards.push({ id: 'before', name: L.before.name, el: card('wine', L.chapters.drinking, h('h2', {}, same ? L.before.same : L.before.changed),
        h('p', { class: 'lede' }, same ? L.before.sameLede : L.before.changedLede),
        pair(L.summary.region, t.region(past.region), t.region(r.name)), pair(L.summary.grape, t.grape(past.grape), t.grape(g.name))) });
    }

    const day = s.weekdays.indexOf(Math.max(...s.weekdays)), month = s.months.indexOf(Math.max(...s.months));
    cards.push({ id: 'rhythm', name: L.rhythm.name, el: card('cream', L.chapters.drinking, h('h2', {}, L.rhythm.title(L.weekdays[day])),
      h('p', { class: 'lede' }, L.rhythm.lede(L.months[month], t.bottles(s.months[month]))),
      columns(s.weekdays, L.weekdaysShort, day, (i, v) => `${L.weekdays[i]}: ${t.bottles(v)}`)) });
  }

  const m = s.community, b = m.best;
  cards.push({ id: 'community', name: L.chapters.community, el: m.notes
    ? card('night', L.chapters.community, h('h2', {}, L.notes.title(t.n(m.notes), m.notes)),
      b ? h('div', { class: 'best' }, h('p', { class: 'score' }, t.dec(b.rating)),
        h('div', {}, h('p', {}, L.notes.best), h('h3', {}, wine(b)), b.others && b.crowd > 0 && h('p', { class: 'note' }, L.notes.crowd(t.dec(b.crowd)))))
        : h('p', { class: 'lede' }, L.notes.unrated(s.year)),
      b?.quote && h('blockquote', {}, b.quote.length > 180 ? `${b.quote.slice(0, 180).replace(/\s+\S*$/, '')} …` : b.quote),
      b?.tied > 0 && h('p', { class: 'note' }, L.notes.tied(t.n(b.tied))))
    : card('night', L.chapters.community, h('h2', {}, L.notes.none(s.year)), h('p', { class: 'lede' }, L.notes.noneLede)) });

  const v = s.crowd;
  if (v) cards.push({ id: 'crowd', name: L.crowd.name, el: card('cream', L.chapters.community, h('h2', {}, v.gap < 0 ? L.crowd.tougher : v.gap > 0 ? L.crowd.kinder : L.crowd.same),
    hero(t.dec(Math.abs(v.gap)), L.crowd.unit(v.gap)), h('p', { class: 'lede' }, L.crowd.lede(t.n(v.wines))),
    h('div', { class: 'group' }, h('p', {}, L.crowd.most), h('h3', {}, wine(v.most)), h('p', { class: 'note' }, L.crowd.scores(t.dec(v.most.rating), t.dec(v.most.crowd))))) });

  const [title, why] = t.persona(s.persona);
  cards.push({ id: 'summary', name: L.summary.name, el: h('section', { class: 'card wine share' }, h('p', { class: 'chapter' }, L.summary.chapter(s.year)), h('h2', {}, title), h('p', { class: 'lede' }, why),
    h('dl', { class: 'summary' }, summaryRows(s).map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v)))),
    showSpend && p.bottles > 0 && h('label', { class: 'check' }, h('input', { type: 'checkbox', id: 'share-spend' }), L.summary.withSpend),
    h('div', { class: 'actions' }, h('button', { class: 'primary', id: 'save', type: 'button' }, L.summary.save), h('button', { class: 'quiet', id: 'restart', type: 'button' }, L.summary.restart))) });
  return cards;
}

export function summaryRows(s, withSpend = false) {
  const { summary } = t.L;
  return [
    [summary.drank, t.bottles(s.drank)],
    s.regions[0] && [summary.region, t.region(s.regions[0].name)],
    s.grapes[0] && [summary.grape, t.grape(s.grapes[0].name)],
    [summary.cellar, t.bottles(s.cellar.end)],
    [summary.notes, t.n(s.community.notes)],
    withSpend && [summary.spent, t.money(s.spend.total, s.spend.currency)],
  ].filter(Boolean);
}
