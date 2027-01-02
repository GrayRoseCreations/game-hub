/*
 * Counts how the games are played, so they can be made better. Every GrayRose Creations game loads this file.
 * It sends no names, emails or messages. A player is only a random code kept in their own browser.
 * Anyone can turn it off with the "What we count" button on the game hub.
 *
 * A game calls Track.begin({ game, id, sum, rows }) when a playthrough starts and Track.end(result) when it is over.
 *   sum(result)  what goes on the "Log Plays" tab
 *   rows(result) more rows, as [tab, id, { Column: value }]
 * A game that asks for the player's age sets window.TRACK_HOLD first. Nothing is counted or kept until the age group is saved as "grc-age"
 * and the game calls Track.allow(). A player in the "kid" group (under 13) is never counted, on any of our pages.
 * If the page is closed or hidden first, the same rows are sent with the result "Left". Coming back and finishing corrects them,
 * because a row with an ID the sheet already has is updated instead of added.
 */
(() => {
  if (window.Track) return;
  const SHEET = 'https://script.google.com/macros/s/AKfycbz9suV_hjx6DwwWPKaUPgp1JwN8aE7-cMofyhMEkpeXs8TwNRtiK9uiUdNl040-1CCTLw/exec';
  const GAMES = {
    'game-hub': 'Game Hub', 'killer-escape': 'Killer Escape', 'summoning-circles': 'Summoning Circles',
    'battle-of-the-bards': 'Battle of the Bards', 'wizards-gamble': "Wizard's Gamble",
    'zoomies-simulator': 'Zoomies Simulator', 'scorchsworn': 'Scorchsworn', 'call-your-hits': 'Call Your Hits',
    'wave-goodbye': 'Beware the Pungeon: Wave Goodbye'
  };
  const get = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
  const put = (key, value) => { try { value === null ? localStorage.removeItem(key) : localStorage.setItem(key, value); } catch { /* storage is blocked */ } };
  const code = () => Array.from(crypto.getRandomValues(new Uint8Array(9)), (b) => (b % 36).toString(36)).join('');

  const folder = location.pathname.split('/')[1];
  const game = GAMES[folder] || '';
  // Only the real website counts. "?test" pages and copies of a game elsewhere do not.
  const isReal = window.TRACK_TEST || (location.hostname === 'grayrosecreations.github.io' && game && !/[?&]test\b/.test(location.search));
  const isKid = () => get('grc-age') === 'kid';
  let held = Boolean(window.TRACK_HOLD) && !get('grc-age');
  const isOff = () => !isReal || held || isKid() || get('grc-count') === 'off';

  let player = 'unknown';
  function forget() { put('grc-player', null); put('grc-wait', null); put('grc-visits', null); player = 'unknown'; }
  function meet() {
    if (isOff()) return;
    player = get('grc-player') || code();
    put('grc-player', player);
  }
  if (isKid()) forget();
  meet();

  // Time with the page on screen. A page left open in a pocket does not count.
  let shown = 0, since = document.hidden ? 0 : Date.now();
  const seconds = () => Math.round((shown + (since ? Date.now() - since : 0)) / 1000);

  // Goes up with every message, and carries on after a refresh, so the sheet knows which copy is newest.
  let save = Math.floor(Date.now() / 1000), live = null, lastSent = '';
  function post(rows, isRetry) {
    if (!rows.length || isOff()) return;
    const keep = () => {
      if (isRetry) return;
      let list = [];
      try { list = JSON.parse(get('grc-wait') || '[]'); } catch { /* start again */ }
      put('grc-wait', JSON.stringify(list.concat(rows).slice(-120)));
    };
    if (navigator.onLine === false) return keep();
    for (let i = 0; i < rows.length; i += 60) {
      const body = JSON.stringify({ type: 'TRACK', rows: rows.slice(i, i + 60) });
      const send = (keepalive) => fetch(SHEET, { method: 'POST', mode: 'no-cors', keepalive, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body });
      // "keepalive" lets it finish after the page closes. Browsers refuse it when too much is on its way at once.
      send(true).catch(() => send(false)).catch(keep);
    }
  }
  const stamp = (rows) => { save += 1; return rows.map(([tab, id, data, isPart]) => [tab, id, isPart ? 0 : save, data]); };

  function playRows(result) {
    const { id, sum, rows, from } = live;
    const minutes = Math.round((seconds() - from) / 6) / 10;
    let all = [];
    try {
      all = [['Log Plays', id, { Player: player, Game: live.game, Result: result, Minutes: minutes, ...sum(result) }], ...(rows ? rows(result, { minutes, player }) : [])];
    } catch (error) { console.warn('Counting failed', error); }
    return all;
  }

  const visit = code();
  let visits = 1;
  const device = () => {
    const small = Math.min(screen.width, screen.height);
    return !matchMedia('(pointer: coarse)').matches ? 'Computer' : small < 600 ? 'Phone' : 'Tablet';
  };
  function cameFrom() {
    if (!document.referrer) return 'Direct';
    const from = new URL(document.referrer);
    return from.host === location.host ? GAMES[from.pathname.split('/')[1]] || 'Our site' : from.host;
  }
  const visitRow = () => ['Log Visits', visit, { Player: player, Game: game, 'Visit Number': visits, Minutes: Math.round(seconds() / 6) / 10, Device: device(), 'Screen Size': `${screen.width}x${screen.height}`, 'Came From': cameFrom() }];

  function snapshot() {
    const rows = [visitRow(), ...(live ? playRows('Left') : [])];
    // Closing a page fires two events. Only the first needs sending.
    const text = JSON.stringify(rows);
    if (text === lastSent) return;
    lastSent = text;
    post(stamp(rows));
  }

  window.Track = {
    get player() { return player; },
    code,
    get isOff() { return isKid() || get('grc-count') === 'off'; },
    turn(on) { put('grc-count', on ? null : 'off'); if (!on) { live = null; forget(); } else meet(); },
    /** Call once the age group is saved. Counting starts now, unless the player is under 13 */
    allow() {
      const was = held;
      held = false;
      if (isKid()) { live = null; forget(); } else if (was) { meet(); arrive(); }
    },
    begin(play) {
      if (isOff()) return '';
      if (live) this.end('Left');
      live = { game, ...play, id: play.id || code(), from: seconds() - (play.before || 0) };
      return live.id;
    },
    end(result) {
      if (!live) return;
      const rows = playRows(result);
      live = null;
      post(stamp(rows));
    },
    /** One row sent right away, for things that happen outside a playthrough, such as buying something */
    note(tab, data, id = code()) { if (!isOff()) post(stamp([[tab, id, { Player: player, ...data }]])); },
    get isPlaying() { return live !== null; }
  };
  if (!isReal) return;

  function arrive() {
    if (isOff()) return;
    visits = (Number(get('grc-visits')) || 0) + 1;
    put('grc-visits', String(visits));
    let waiting = [];
    try { waiting = JSON.parse(get('grc-wait') || '[]'); } catch { /* nothing kept */ }
    put('grc-wait', null);
    post(waiting);
    post(stamp([visitRow()]));
  }
  arrive();
  const hide = () => {
    if (since) { shown += Date.now() - since; since = 0; }
    snapshot();
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hide();
    else since = since || Date.now();
  });
  window.addEventListener('pagehide', hide);
  window.addEventListener('pageshow', () => { since = since || Date.now(); });

  // The first few things that go wrong on a page.
  let crashes = 0;
  const seen = new Set();
  const crash = (message, where) => {
    const text = String(message || 'Unknown').slice(0, 250);
    if (crashes >= 3 || seen.has(text) || text === 'Script error.' || text.includes('ResizeObserver')) return;
    seen.add(text);
    crashes += 1;
    post(stamp([['Log Crashes', `${visit}-${crashes}`, { Player: player, Game: game, Problem: text, Where: String(where || '').slice(0, 200), Device: device(), Browser: navigator.userAgent.slice(0, 200), 'While Playing': live ? 'Yes' : 'No' }]]));
  };
  window.addEventListener('error', (e) => e.message && crash(e.message, `${(e.filename || '').split('/').pop()}:${e.lineno}:${e.colno}`));
  window.addEventListener('unhandledrejection', (e) => crash(e.reason?.message || e.reason, (e.reason?.stack || '').split('\n')[1]));
})();
