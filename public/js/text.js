// All text som visas i korten. Lägg till ett språk genom att kopiera objektet.
const REGIONS = { Piedmont: 'Piemonte', Burgundy: 'Bourgogne', Tuscany: 'Toscana', Rhône: 'Rhône', Sicily: 'Sicilien', Lombardy: 'Lombardiet',
  Italy: 'Italien', France: 'Frankrike', Germany: 'Tyskland', Spain: 'Spanien', Austria: 'Österrike', 'South Africa': 'Sydafrika', California: 'Kalifornien' };
const GRAPES = { 'Champagne Blend': 'Champagne-blend', 'Red Bordeaux Blend': 'Röd Bordeaux-blend', 'White Bordeaux Blend': 'Vit Bordeaux-blend',
  'Red Rhone Blend': 'Röd Rhône-blend', 'White Rhone Blend': 'Vit Rhône-blend', 'Red Blend': 'Röd blend', 'White Blend': 'Vit blend' };

export const n = v => new Intl.NumberFormat('sv-SE', { maximumFractionDigits: 0 }).format(v);
export const dec = v => new Intl.NumberFormat('sv-SE', { maximumFractionDigits: 1 }).format(v);
export const money = (v, currency) => {
  const step = v >= 10000 ? 100 : v >= 1000 ? 10 : 1;
  try { return new Intl.NumberFormat('sv-SE', { style: 'currency', currency, maximumFractionDigits: 0 }).format(Math.round(v / step) * step); }
  catch { return `${n(v)} ${currency}`; }
};
export const bottles = v => `${n(v)} ${v === 1 ? 'flaska' : 'flaskor'}`;
export const region = v => REGIONS[v] || v;
export const grape = v => GRAPES[v] || v;
export const WEEKDAYS = ['måndag', 'tisdag', 'onsdag', 'torsdag', 'fredag', 'lördag', 'söndag'];
export const MONTHS = ['januari', 'februari', 'mars', 'april', 'maj', 'juni', 'juli', 'augusti', 'september', 'oktober', 'november', 'december'];

export function persona({ type, name }) {
  return {
    collector: ['Samlaren', 'Källaren fylls på betydligt snabbare än den töms. Framtida du tackar.'],
    patient: ['Den tålmodiga', 'Inget drucket under året. Flaskorna får vila vidare.'],
    grape: [`${grape(name)}-romantikern`, `Du provar gärna annat, men återvänder alltid till ${grape(name)}.`],
    region: [`${region(name)}-kännaren`, `När korken åker ur är det oftast ${region(name)} i glaset.`],
    explorer: ['Upptäckaren', 'Nästan varje flaska tar dig till ett nytt ställe på kartan.'],
    bonvivant: ['Livsnjutaren', 'Lite av varje, och alltid något gott. Du låter tillfället välja vin.'],
  }[type];
}
