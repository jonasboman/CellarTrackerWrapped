import { fetchAll, LoginError } from './cellartracker.js';
import { readExport, FileError, TABLES } from './files.js';
import { prepare, compute, selectableYears } from './stats.js';
import { demoData } from './demo.js';
import { buildCards, h } from './cards.js';
import { saveImage } from './share.js';
import { L, LANGUAGES, setLanguage } from './i18n.js';

const $ = id => document.getElementById(id);
const show = id => { for (const v of ['start', 'loading', 'story']) $(v).hidden = v !== id; };
let data, stats, cards = [], index = 0, demo = false, showSpend = true, error = '';

const showError = key => { error = key; $('error').textContent = key && L.errors[key]; };

function useLanguage(code) {
  const chosen = setLanguage(code);
  document.documentElement.lang = chosen;
  document.title = L.brand;
  document.querySelector('meta[name=description]').content = L.page.description;
  document.querySelectorAll('[data-t]').forEach(el => { el.textContent = el.dataset.t === 'brand' ? L.brand : L.page[el.dataset.t]; });
  document.querySelectorAll('[data-t-label]').forEach(el => el.setAttribute('aria-label', L.page[el.dataset.tLabel]));
  $('language').value = chosen;
  showError(error);
  showFileErrors();
  if (stats) render(index);
}

// localStorage may be unavailable; the choice then only lasts until the page is reloaded.
const saved = { get: k => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* optional */ } } };

$('language').replaceChildren(...Object.entries(LANGUAGES).map(([code, l]) => h('option', { value: code, lang: code }, l.name)));
$('language').addEventListener('change', e => { saved.set('language', e.target.value); useLanguage(e.target.value); });
$('spend').checked = saved.get('showSpend') !== 'no';
$('spend').addEventListener('change', e => {
  showSpend = e.target.checked;
  saved.set('showSpend', showSpend ? 'yes' : 'no');
  if (!stats) return;
  const current = cards[index].name, fallback = index;
  render(index);
  const same = cards.findIndex(c => c.name === current);
  go(same < 0 ? Math.min(fallback, cards.length - 1) : same);
});
document.querySelectorAll('.gear').forEach(b => b.addEventListener('click', () => { $('year-row').hidden = !stats; $('settings').showModal(); }));
$('settings-close').addEventListener('click', () => $('settings').close());
$('settings').addEventListener('click', e => { if (e.target === $('settings')) $('settings').close(); });

$('login').addEventListener('submit', async e => {
  e.preventDefault();
  const user = $('handle').value.trim(), password = $('password').value;
  $('password').value = '';
  showError('');
  show('loading');
  try { open(await fetchAll(user, password), false); }
  catch (err) {
    show('start');
    showError(err instanceof LoginError ? 'login' : 'fetch');
    $('password').focus();
  }
});
$('demo').addEventListener('click', () => { showError(''); open(demoData(), true); });

// Files are kept in memory only while the dialog is open, and are never sent or stored.
let picked = {}, fileErrors = [];
const showFileErrors = () => { $('file-error').textContent = fileErrors.map(([key, name]) => L.errors[key](name)).join(' '); };
function showPicked() {
  document.querySelectorAll('[data-table]').forEach(el => { el.querySelector('.added').hidden = !picked[el.dataset.table]; });
  $('files-show').disabled = !TABLES.every(t => picked[t]);
  showFileErrors();
}
async function addFiles(files) {
  const target = picked, errors = [];
  for (const file of files) {
    try { const { table, rows } = readExport(await file.arrayBuffer()); target[table] = rows; }
    catch (err) { errors.push([err instanceof FileError && err.reason === 'signedOut' ? 'fileSignedOut' : 'fileUnknown', file.name]); }
  }
  if (target !== picked) return; // the dialog was closed while reading
  fileErrors = errors;
  showPicked();
}
function forgetFiles() { picked = {}; fileErrors = []; $('file-input').value = ''; showPicked(); }
$('open-files').addEventListener('click', () => { showError(''); forgetFiles(); $('files').showModal(); });
$('files-close').addEventListener('click', () => { forgetFiles(); $('files').close(); });
// Covers Esc. The event can arrive late, when the dialog has already been opened again.
$('files').addEventListener('close', () => { if (!$('files').open) forgetFiles(); });
$('file-input').addEventListener('change', async e => { const files = [...e.target.files]; e.target.value = ''; await addFiles(files); });
$('files').addEventListener('dragover', e => { e.preventDefault(); $('drop').classList.add('over'); });
$('files').addEventListener('dragleave', () => $('drop').classList.remove('over'));
$('files').addEventListener('drop', e => { e.preventDefault(); $('drop').classList.remove('over'); addFiles([...e.dataTransfer.files]); });
$('files-show').addEventListener('click', () => { const raw = picked; forgetFiles(); $('files').close(); open(raw, false); });

function open(raw, isDemo) {
  demo = isDemo; showSpend = $('spend').checked;
  data = prepare(raw);
  const years = selectableYears(data, new Date().getFullYear());
  if (!years.length) { show('start'); showError('empty'); return; }
  $('year').replaceChildren(...years.map(y => h('option', { value: y }, String(y))));
  show('story');
  start(years[0]);
}

function start(year) {
  stats = compute(data, year);
  render(0);
}

function render(i) {
  const withSpend = $('share-spend')?.checked;
  cards = buildCards(stats, { showSpend, demo });
  $('cards').replaceChildren(...cards.map(c => c.el));
  $('progress').replaceChildren(...cards.map(() => h('i')));
  if (withSpend && $('share-spend')) $('share-spend').checked = true;
  $('save').addEventListener('click', () => saveImage(stats, $('share-spend')?.checked));
  $('restart').addEventListener('click', () => { data = stats = null; $('cards').replaceChildren(); show('start'); });
  go(Math.min(i, cards.length - 1));
}

function go(i) {
  if (i < 0 || i >= cards.length) return;
  index = i;
  cards.forEach((c, j) => { c.el.classList.toggle('active', j === i); c.el.inert = j !== i; });
  [...$('progress').children].forEach((x, j) => x.classList.toggle('done', j <= i));
  $('stage').dataset.tone = cards[i].el.classList.contains('cream') ? 'light' : 'dark';
  $('prev').disabled = i === 0; $('next').disabled = i === cards.length - 1;
  $('position').textContent = L.position(cards[i].name, i + 1, cards.length);
}

$('year').addEventListener('change', e => start(+e.target.value));
$('prev').addEventListener('click', () => go(index - 1));
$('next').addEventListener('click', () => go(index + 1));
$('cards').addEventListener('click', e => {
  if (e.target.closest('button, a, input, label') || String(getSelection())) return;
  const box = $('cards').getBoundingClientRect();
  go(index + (e.clientX - box.left < box.width * 0.3 ? -1 : 1));
});
addEventListener('keydown', e => {
  if ($('story').hidden || $('settings').open || e.target.matches('input')) return;
  if (e.key === 'ArrowRight') go(index + 1);
  if (e.key === 'ArrowLeft') go(index - 1);
});

useLanguage(saved.get('language'));
