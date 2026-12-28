import { fetchAll, LoginError } from './cellartracker.js';
import { prepare, compute, selectableYears } from './stats.js';
import { demoData } from './demo.js';
import { buildCards, h } from './cards.js';
import { saveImage } from './share.js';

const $ = id => document.getElementById(id);
const show = id => { for (const v of ['start', 'loading', 'story']) $(v).hidden = v !== id; };
let data, stats, cards = [], index = 0, demo = false, showSpend = true;

$('login').addEventListener('submit', async e => {
  e.preventDefault();
  const user = $('handle').value.trim(), password = $('password').value;
  $('password').value = '';
  $('error').textContent = '';
  show('loading');
  try { open(await fetchAll(user, password), false); }
  catch (err) {
    show('start');
    $('error').textContent = err instanceof LoginError
      ? 'CellarTracker kände inte igen uppgifterna. Kontrollera handle och lösenord och försök igen.'
      : 'Det gick inte att hämta din data från CellarTracker. Vänta en stund och försök igen.';
    $('password').focus();
  }
});
$('demo').addEventListener('click', () => open(demoData(), true));

function open(raw, isDemo) {
  demo = isDemo; showSpend = $('spend').checked;
  data = prepare(raw);
  const years = selectableYears(data, new Date().getFullYear());
  if (!years.length) { show('start'); $('error').textContent = 'Kontot har inga köp, druckna flaskor eller vinnoter från de senaste åren.'; return; }
  $('year').replaceChildren(...years.map(y => h('option', { value: y }, String(y))));
  show('story');
  start(years[0]);
}

function start(year) {
  stats = compute(data, year);
  cards = buildCards(stats, { showSpend, demo });
  $('cards').replaceChildren(...cards.map(c => c.el));
  $('progress').replaceChildren(...cards.map(() => h('i')));
  $('save')?.addEventListener('click', () => saveImage(stats, $('share-spend')?.checked));
  $('restart')?.addEventListener('click', () => { data = stats = null; $('cards').replaceChildren(); show('start'); });
  go(0);
}

function go(i) {
  if (i < 0 || i >= cards.length) return;
  index = i;
  cards.forEach((c, j) => { c.el.classList.toggle('active', j === i); c.el.inert = j !== i; });
  [...$('progress').children].forEach((x, j) => x.classList.toggle('done', j <= i));
  $('stage').dataset.tone = cards[i].el.classList.contains('cream') ? 'light' : 'dark';
  $('prev').disabled = i === 0; $('next').disabled = i === cards.length - 1;
  $('position').textContent = `${cards[i].name}, kort ${i + 1} av ${cards.length}`;
}

$('year').addEventListener('change', e => { start(+e.target.value); e.target.blur(); });
$('prev').addEventListener('click', () => go(index - 1));
$('next').addEventListener('click', () => go(index + 1));
$('cards').addEventListener('click', e => {
  if (e.target.closest('button, a, input, label') || String(getSelection())) return;
  const box = $('cards').getBoundingClientRect();
  go(index + (e.clientX - box.left < box.width * 0.3 ? -1 : 1));
});
addEventListener('keydown', e => {
  if ($('story').hidden || e.target.matches('select, input')) return;
  if (e.key === 'ArrowRight') go(index + 1);
  if (e.key === 'ArrowLeft') go(index - 1);
});
