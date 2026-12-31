const $ = (s, el) => (el || document).querySelector(s);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function fmtUsd(v) { if (v == null || !Number.isFinite(v)) return '—'; const a = Math.abs(v); if (a >= 1e12) return '$' + (v / 1e12).toFixed(2) + 'T'; if (a >= 1e9) return '$' + (v / 1e9).toFixed(2) + 'B'; if (a >= 1e6) return '$' + (v / 1e6).toFixed(2) + 'M'; if (a >= 1e3) return '$' + (v / 1e3).toFixed(1) + 'K'; if (a >= 1) return '$' + v.toFixed(2); if (a >= 0.01) return '$' + v.toFixed(4); return '$' + v.toFixed(6); }
const pctHtml = (v) => (v == null || !Number.isFinite(v)) ? '<span class="muted">—</span>' : '<span class="' + (v >= 0 ? 'up' : 'down') + '">' + (v >= 0 ? '▲' : '▼') + ' ' + Math.abs(v).toFixed(2) + '%</span>';
const KEY = 'chainpulse.watchlist.v1';
function getIds() { try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a.filter((x) => typeof x === 'string') : []; } catch (e) { return []; } }
function setIds(list) { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) {} }
const root = $('#watchlist-root');
async function renderWatchlist() {
  const ids = getIds();
  if (!ids.length) { root.innerHTML = '<div class="empty">Your watchlist is empty.<br><a class="btn" href="/coins.html" style="margin-top:14px">Browse coins</a></div>'; return; }
  root.innerHTML = '<p class="hint">Loading live prices…</p>';
  const settled = await Promise.allSettled(ids.map((id) => fetch('/api/coin?id=' + encodeURIComponent(id), { headers: { accept: 'application/json' } }).then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })));
  root.innerHTML = settled.map((s, i) => {
    const coinId = ids[i];
    if (s.status === 'fulfilled') {
      const c = s.value;
      return '<div class="item"><span class="lbl"><a href="/coin.html?id=' + encodeURIComponent(c.id || coinId) + '">' + esc(c.name) + '</a> <span class="sym">' + esc(c.symbol) + '</span></span><span class="pts">' + fmtUsd(c.price) + ' · ' + pctHtml(c.change24h) + '</span><span class="dtl">Market cap ' + fmtUsd(c.marketCap) + ' · 24h volume ' + fmtUsd(c.volume24h) + ' <button class="btn small danger" type="button" data-remove="' + esc(coinId) + '">Remove</button></span></div>';
    }
    return '<div class="item"><span class="lbl">' + esc(coinId) + '</span><span class="pts">unavailable</span><span class="dtl">Could not load right now. <button class="btn small danger" type="button" data-remove="' + esc(coinId) + '">Remove</button></span></div>';
  }).join('');
}
root.addEventListener('click', (ev) => {
  const btn = ev.target.closest ? ev.target.closest('[data-remove]') : null;
  if (!btn) return;
  setIds(getIds().filter((x) => x !== btn.getAttribute('data-remove')));
  renderWatchlist();
});
$('#wl-form').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const input = $('#wl-add');
  const note = $('#wl-note');
  const v = input.value.trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]*$/.test(v)) { if (note) note.textContent = 'Enter a numeric CoinLore coin ID (see the URL on a coin page).'; return; }
  const ids = getIds();
  if (!ids.includes(v)) ids.push(v);
  setIds(ids); input.value = '';
  if (note) note.textContent = 'Added “' + v + '”. Prices below are live.';
  renderWatchlist();
});
renderWatchlist();

/* ChainPulse Web3 motion: scroll reveal + cursor glow/tilt (animation only) */
(function () {
  try {
    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var fine = window.matchMedia && window.matchMedia('(pointer: fine)').matches;
    if (!reduced && 'IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          var t = en.target;
          t.classList.add('in');
          setTimeout(function () { t.style.transitionDelay = ''; t.classList.remove('reveal', 'in'); }, 1400);
          io.unobserve(t);
        });
      }, { threshold: 0.08 });
      var ri = 0;
      document.querySelectorAll('.section, .card, .panel, .tblwrap, .stats .stat').forEach(function (el) {
        el.classList.add('reveal');
        el.style.transitionDelay = ((ri++ % 5) * 70) + 'ms';
        io.observe(el);
      });
    }
    var lastTilt = null;
    document.addEventListener('pointermove', function (e) {
      var el = e.target && e.target.closest ? e.target.closest('.card, .panel, .stats .stat') : null;
      if (lastTilt && lastTilt !== el) { lastTilt.style.setProperty('--rx', '0deg'); lastTilt.style.setProperty('--ry', '0deg'); lastTilt = null; }
      if (!el) return;
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      var px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      el.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
      el.style.setProperty('--my', (py * 100).toFixed(1) + '%');
      if (fine && !reduced && (el.classList.contains('card') || el.classList.contains('stat'))) {
        el.style.setProperty('--ry', ((px - 0.5) * 7).toFixed(2) + 'deg');
        el.style.setProperty('--rx', ((0.5 - py) * 6).toFixed(2) + 'deg');
        lastTilt = el;
      }
    }, { passive: true });
  } catch (e) {}
})();
