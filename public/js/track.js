// Anonymous usage statistics: which feature was used, never by whom or with what data.
// No cookies or identifiers. src/worker.js lists the only values that are accepted.
export function track(event, detail = '') {
  if (navigator.globalPrivacyControl || navigator.doNotTrack === '1') return;
  const body = JSON.stringify({ event, detail, language: document.documentElement.lang });
  // Statistics must never get in the way of the app, so failures are ignored.
  fetch('/event', { method: 'POST', body, keepalive: true, credentials: 'omit' }).catch(() => {});
}

export const device = () => (matchMedia('(max-width: 767px)').matches ? 'mobile' : 'desktop');
export const elapsed = ms => (ms < 5000 ? '0-5s' : ms < 15000 ? '5-15s' : ms < 30000 ? '15-30s' : '30s+');

// The file and line of an unexpected error. The message is left out, since it could contain the user's data.
export const place = stack => /([\w-]+\.js):(\d+)/.exec(stack ?? '')?.slice(1).join(':') ?? 'unknown';

export function trackCrashes() {
  let left = 5; // a repeating error shouldn't send events forever
  const crash = error => { if (left-- > 0) track('crash', place(error?.stack)); };
  addEventListener('error', e => crash(e.error));
  addEventListener('unhandledrejection', e => crash(e.reason));
}
