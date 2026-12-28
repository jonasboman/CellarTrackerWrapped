// Tolkar CellarTrackers CSV. Decimaltecken och datumformat följer användarens kontoinställningar.
export function parseCsv(text) {
  const rows = [];
  let row = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') field += c;
      else if (text[i + 1] === '"') { field += '"'; i++; }
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n') { row.push(field.replace(/\r$/, '')); rows.push(row); row = []; field = ''; }
    else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const [head = [], ...body] = rows;
  return body.filter(r => r.length === head.length)
    .map(r => Object.fromEntries(head.map((k, i) => [k, r[i]])));
}

export function num(value) {
  let s = String(value ?? '').replace(/[^\d.,-]/g, '');
  const comma = s.lastIndexOf(','), dot = s.lastIndexOf('.');
  if (comma > -1 && dot > -1) s = comma > dot ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else s = s.replace(',', '.');
  return parseFloat(s) || 0;
}

// Ger en funktion som tolkar datum till {y, m, d}. Dag/månad-ordningen avgörs av hela kolumnen.
export function dateParser(samples) {
  const dayFirst = samples.some(s => /^(\d{1,2})[/.-]\d{1,2}[/.-]\d{4}/.test(s) && parseInt(s, 10) > 12)
    || samples.some(s => /^\d{1,2}\.\d{1,2}\.\d{4}/.test(s));
  return s => {
    let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s || '');
    if (m) return valid(+m[1], +m[2], +m[3]);
    m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/.exec(s || '');
    if (!m) return null;
    return dayFirst ? valid(+m[3], +m[2], +m[1]) : valid(+m[3], +m[1], +m[2]);
  };
}
// CellarTracker kan ange 1900-datum när datum saknas.
const valid = (y, m, d) => (y > 1950 && m >= 1 && m <= 12 && d >= 1 && d <= 31 ? { y, m, d } : null);
