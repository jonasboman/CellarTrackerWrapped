// Prints usage for the last 30 days (or the number of days given): npm run usage -- 7
const { CLOUDFLARE_ACCOUNT_ID: account, ANALYTICS_TOKEN: token } = process.env;
const days = Number(process.argv[2] ?? 30);
if (!account || !token) { console.error('Add CLOUDFLARE_ACCOUNT_ID and ANALYTICS_TOKEN to .env, see README.md.'); process.exit(1); }
if (!Number.isInteger(days) || days < 1 || days > 90) { console.error('Choose between 1 and 90 days.'); process.exit(1); }

const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/analytics_engine/sql`, {
  method: 'POST', headers: { Authorization: `Bearer ${token}` },
  // Cloudflare may store a sample of the events; _sample_interval says how many each row stands for.
  body: `SELECT blob1 AS event, blob2 AS detail, blob3 AS language, SUM(_sample_interval) AS count
    FROM cellartracker_wrapped WHERE timestamp > NOW() - INTERVAL '${days}' DAY
    GROUP BY event, detail, language ORDER BY event, count DESC`,
});
if (!res.ok) { console.error(`Cloudflare responded with ${res.status}: ${await res.text()}`); process.exit(1); }
const { data } = await res.json();
if (data.length) console.table(data.map(r => ({ ...r, count: Number(r.count) })));
else console.log(`No events in the last ${days} days.`);
