// Receives anonymous usage events. Everything else is static files, served without running this code.
// Only the fixed values below are accepted, so personal data can't end up in the statistics.
export const EVENTS = {
  visit: ['mobile', 'desktop'],
  started: ['signin', 'files'], // sign-in submitted or file dialog opened
  fetched: ['0-5s', '5-15s', '15-30s', '30s+'],
  shown: ['signin', 'files', 'example'],
  'after-example': ['signin', 'files'], // own Wrapped shown after the example in the same visit
  language: ['en', 'sv'],
  card: ['intro', 'cellar', 'spend', 'favorites', 'regions', 'grapes', 'firsts', 'wait', 'before', 'rhythm', 'community', 'crowd', 'summary'],
  year: ['0', '1', '2', '3', '4', '5'], // years back from the current one
  cost: ['shown', 'hidden'],
  image: ['with-cost', 'without-cost'],
  delivery: ['shared', 'downloaded', 'cancelled'],
  error: ['login', 'fetch-timeout', 'fetch-network', 'fetch-status', 'fetch-other', 'empty', 'fileUnknown', 'fileSignedOut'],
  crash: /^([\w-]+\.js:\d+|unknown)$/, // where in the app's own code, never the message
};

export function isAllowed({ event, detail, language } = {}) {
  if (!Object.hasOwn(EVENTS, event) || !EVENTS.language.includes(language) || typeof detail !== 'string' || detail.length > 40) return false;
  const allowed = EVENTS[event];
  return Array.isArray(allowed) ? allowed.includes(detail) : allowed.test(detail);
}

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== '/event') return new Response('Not found', { status: 404 });
    if (request.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } });
    if (request.headers.get('Sec-Fetch-Site') !== 'same-origin') return new Response(null, { status: 403 });
    if (!(Number(request.headers.get('Content-Length')) <= 200)) return new Response(null, { status: 413 });
    const data = await request.json().catch(() => null);
    if (!isAllowed(data ?? {})) return new Response(null, { status: 400 });
    env.USAGE.writeDataPoint({ indexes: [data.event], blobs: [data.event, data.detail, data.language] });
    return new Response(null, { status: 204 });
  },
};
