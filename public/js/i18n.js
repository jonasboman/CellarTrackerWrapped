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
  const step = v >= 10000 ? 100 : v >= 1000 ? 10 : 1, rounded = Math.round(v / step) * step;
  try {
    const text = format(rounded, { style: 'currency', currency, currencyDisplay: 'narrowSymbol', maximumFractionDigits: 0 });
    // Kronor go after the amount in every language; English formatting would put "kr" first.
    return text.startsWith('kr') ? `${n(rounded)}\u00a0kr` : text;
  } catch { return `${n(rounded)}\u00a0${currency}`; }
};
// A waiting time in the largest unit that makes sense, as [value, unit].
export function duration(days) {
  const [value, unit] = days >= 365 ? [Math.round(days / 36.525) / 10, 'years'] : days >= 60 ? [Math.round(days / 30.44), 'months'] : [Math.round(days), 'days'];
  return [dec(value), L.wait[unit](value)];
}
export const bottles = v => L.bottles(n(v), v);
export const region = v => L.regionNames[v] || v;
export const grape = v => L.grapeNames[v] || v;
export const persona = ({ type, name }) => L.personas[type](type === 'grape' ? grape(name) : region(name));
