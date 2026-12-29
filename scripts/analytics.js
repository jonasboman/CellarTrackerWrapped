// Reads the usage statistics from Cloudflare. Shared by usage.js and dashboard.js.
const pad = n => String(n).padStart(2, '0');
const dateKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// A period is '24h' or a number of days in local time, today included.
// Gives its exact start and the hours or days it is divided into.
export function period(value, now = new Date()) {
  if (value === '24h') {
    const start = new Date(now - 24 * 3600e3), slots = Array.from({ length: 25 }, (_, i) => new Date(+start + i * 3600e3));
    return { start, unit: 'HOUR', slots: [...new Set(slots.map(d => `${dateKey(d)} ${pad(d.getHours())}`))] };
  }
  const days = Number(value);
  if (!Number.isInteger(days) || days < 1 || days > 90) throw new Error('Choose 24h or between 1 and 90 days.');
  const slots = Array.from({ length: days }, (_, i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - days + 1 + i));
  return { start: slots[0], unit: 'DAY', slots: slots.map(dateKey) };
}

async function query(sql) {
  const { CLOUDFLARE_ACCOUNT_ID: account, ANALYTICS_TOKEN: token } = process.env;
  if (!account || !token) throw new Error('Add CLOUDFLARE_ACCOUNT_ID and ANALYTICS_TOKEN to .env, see README.md.');
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/analytics_engine/sql`, {
    method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: sql, signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`Cloudflare responded with ${res.status}: ${await res.text()}`);
  return (await res.json()).data.map(r => ({ ...r, count: Number(r.count) }));
}

const since = ({ start }) => `timestamp >= toDateTime(${Math.floor(start / 1000)})`;

// Cloudflare may store a sample of the events; _sample_interval says how many each row stands for.
export const totals = p => query(`SELECT blob1 AS event, blob2 AS detail, blob3 AS language, SUM(_sample_interval) AS count
  FROM cellartracker_wrapped WHERE ${since(p)} GROUP BY event, detail, language ORDER BY event, count DESC`);

export async function visits(p) {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const rows = await query(`SELECT toStartOfInterval(timestamp, INTERVAL '1' ${p.unit}, '${zone}') AS slot, blob2 AS device, SUM(_sample_interval) AS count
    FROM cellartracker_wrapped WHERE blob1 = 'visit' AND ${since(p)} GROUP BY slot, device`);
  return fill(rows, p.slots);
}

// Hours and days without visits are missing from the answer, but should show as zero.
export function fill(rows, slots) {
  const count = (slot, device) => rows.find(r => r.slot.startsWith(slot) && r.device === device)?.count ?? 0;
  return slots.map(slot => ({ slot, desktop: count(slot, 'desktop'), mobile: count(slot, 'mobile') }));
}
