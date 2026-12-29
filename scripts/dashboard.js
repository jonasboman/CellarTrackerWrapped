// Shows the usage statistics as charts on this computer only: npm run dashboard
// The Cloudflare token stays in this process and is never sent to the page.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { period, totals, visits } from './analytics.js';
import { EVENTS } from '../src/worker.js';

const PORT = 8788, HOSTS = [`localhost:${PORT}`, `127.0.0.1:${PORT}`];
const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy':
  "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'" };

const server = createServer(async (req, res) => {
  const send = (status, type, body) => res.writeHead(status, { ...headers, 'Content-Type': `${type}; charset=utf-8` }).end(body);
  // Other sites must not be able to reach the page by pointing their own name at this computer.
  if (!HOSTS.includes(req.headers.host)) return send(403, 'text/plain', 'Forbidden');
  const url = new URL(req.url, `http://${HOSTS[0]}`);
  try {
    if (url.pathname === '/') return send(200, 'text/html', await readFile(new URL('./dashboard.html', import.meta.url)));
    if (url.pathname !== '/data') return send(404, 'text/plain', 'Not found');
    const p = period(url.searchParams.get('period'));
    const [events, perSlot] = await Promise.all([totals(p), visits(p)]);
    send(200, 'application/json', JSON.stringify({ events, visits: perSlot, unit: p.unit, cards: EVENTS.card }));
  } catch (err) { send(500, 'text/plain', err.message); }
});
server.on('error', err => { console.error(err.code === 'EADDRINUSE' ? `Port ${PORT} is in use. Is the dashboard already running?` : err.message); process.exitCode = 1; });
server.listen(PORT, '127.0.0.1', () => console.log(`Dashboard: http://${HOSTS[0]} (stop with Ctrl+C)`));
