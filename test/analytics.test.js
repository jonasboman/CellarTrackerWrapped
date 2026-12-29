import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { period, fill } from '../scripts/analytics.js';
import { EVENTS } from '../src/worker.js';

test('statistics: days and hours without visits are filled with zeros', () => {
  const now = new Date(2027, 0, 1, 15, 30), days = period('3', now), hours = period('24h', now);
  assert.deepEqual(days.slots, ['2026-12-30', '2026-12-31', '2027-01-01']);
  assert.deepEqual(fill([{ slot: '2026-12-31 00:00:00', device: 'mobile', count: 2 }], days.slots),
    [{ slot: '2026-12-30', desktop: 0, mobile: 0 }, { slot: '2026-12-31', desktop: 0, mobile: 2 }, { slot: '2027-01-01', desktop: 0, mobile: 0 }]);
  assert.equal(now - hours.start, 24 * 3600e3);
  assert.deepEqual([hours.slots.length, hours.slots[0], hours.slots.at(-1)], [25, '2026-12-31 15', '2027-01-01 15']); // both ends are partial hours
  assert.equal(fill([{ slot: '2027-01-01 09:00:00', device: 'desktop', count: 3 }], hours.slots)[18].desktop, 3);
});
test('statistics: only 24h and 1 to 90 days can be asked for', () => {
  assert.equal(period('7').slots.length, 7);
  for (const bad of ['0', '91', '1.5', '25h', "1' DAY", undefined]) assert.throws(() => period(bad));
});
test('dashboard: every card and error has a name', async () => {
  const html = await readFile(new URL('../scripts/dashboard.html', import.meta.url), 'utf8');
  const keys = name => new RegExp(`const ${name} = \\{([^}]*)\\}`).exec(html)[1].match(/[\w-]+(?='?: ')/g);
  assert.deepEqual(keys('CARDS'), EVENTS.card);
  assert.deepEqual(keys('ERRORS').sort(), [...EVENTS.error].sort());
});
