// Parses CellarTracker's CSV. Decimal separators and date formats follow the user's account settings.
// Files saved again from a spreadsheet may use semicolons or tabs, so the separator is read from the header.
export function parseCsv(text) {
  const header = text.split('\n', 1)[0], count = d => header.split(d).length;
  const separator = [';', '\t'].find(d => count(d) > count(',')) || ',';
  const rows = [];
  let row = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') field += c;
      else if (text[i + 1] === '"') { field += '"'; i++; }
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === separator) { row.push(field); field = ''; }
    else if (c === '\n') { row.push(field.replace(/\r$/, '')); rows.push(row); row = []; field = ''; }
    else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const [columns = [], ...body] = rows;
  return { columns, rows: body.filter(r => r.length === columns.length)
    .map(r => Object.fromEntries(columns.map((k, i) => [k, r[i]]))) };
}

export function num(value) {
  let s = String(value ?? '').replace(/[^\d.,-]/g, '');
  const comma = s.lastIndexOf(','), dot = s.lastIndexOf('.');
  if (comma > -1 && dot > -1) s = comma > dot ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else s = s.replace(',', '.');
  return parseFloat(s) || 0;
}

// Returns a function that parses dates to {y, m, d}. The day/month order is inferred from the whole column.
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
// CellarTracker may use a 1900 date when the date is missing.
const valid = (y, m, d) => (y > 1950 && m >= 1 && m <= 12 && d >= 1 && d <= 31 ? { y, m, d } : null);
