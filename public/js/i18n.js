import en from './lang/en.js';
import sv from './lang/sv.js';

// To add a language: put a file in lang/ with the same keys as en.js and include it here.
export const LANGUAGES = { en, sv };
export const DEFAULT = 'en';
export let L = LANGUAGES[DEFAULT]; // selected language, updated in every module that imports L

export function setLanguage(code) {
  const chosen = Object.hasOwn(LANGUAGES, code) ? code : DEFAULT;
  L = LANGUAGES[chosen];
  return chosen;
}

const format = (v, options) => new Intl.NumberFormat(L.locale, options).format(v);
export const n = v => format(v, { maximumFractionDigits: 0 });
export const dec = v => format(v, { maximumFractionDigits: 1 });
export const percent = v => format(v, { style: 'percent', maximumFractionDigits: 0 });
export const money = (v, currency) => {
  const step = v >= 10000 ? 100 : v >= 1000 ? 10 : 1;
  try { return format(Math.round(v / step) * step, { style: 'currency', currency, currencyDisplay: 'narrowSymbol', maximumFractionDigits: 0 }); }
  catch { return `${n(v)} ${currency}`; }
};
export const bottles = v => L.bottles(n(v), v);
export const region = v => L.regionNames[v] || v;
export const grape = v => L.grapeNames[v] || v;
export const persona = ({ type, name }) => L.personas[type](type === 'grape' ? grape(name) : region(name));
