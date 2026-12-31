const $ = (s, el) => (el || document).querySelector(s);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function fmtUsd(v) { if (v == null || !Number.isFinite(v)) return '—'; const a = Math.abs(v); if (a >= 1e12) return '$' + (v / 1e12).toFixed(2) + 'T'; if (a >= 1e9) return '$' + (v / 1e9).toFixed(2) + 'B'; if (a >= 1e6) return '$' + (v / 1e6).toFixed(2) + 'M'; if (a >= 1e3) return '$' + (v / 1e3).toFixed(1) + 'K'; if (a >= 1) return '$' + v.toFixed(2); if (a >= 0.01) return '$' + v.toFixed(4); return '$' + v.toFixed(6); }
const pctHtml = (v) => (v == null || !Number.isFinite(v)) ? '<span class="muted">—</span>' : '<span class="' + (v >= 0 ? 'up' : 'down') + '">' + (v >= 0 ? '▲' : '▼') + ' ' + Math.abs(v).toFixed(2) + '%</span>';
let page = 1, size = 25, q = '';
const body = $('#coins-body'), info = $('#page-info'), prev = $('#prev-page'), next = $('#next-page');
function rowCoin(c) { return '<tr><td class="num">' + (c.rank != null ? c.rank : '—') + '</td><td><span class="coin-name"><a href="/coin.html?id=' + encodeURIComponent(c.id || '') + '">' + esc(c.name) + '</a><span class="sym">' + esc(c.symbol) + '</span></span></td><td class="num">' + fmtUsd(c.price) + '</td><td class="num">' + pctHtml(c.change24h) + '</td><td class="num">' + pctHtml(c.change7d) + '</td><td class="num">' + fmtUsd(c.marketCap) + '</td></tr>'; }
async function loadCoins() {
  body.innerHTML = '<tr><td colspan="6" class="muted">Loading live prices…</td></tr>';
  try {
    const url = q ? '/api/coins?q=' + encodeURIComponent(q) : '/api/coins?page=' + page + '&size=' + size;
    const res = await fetch(url, { headers: { accept: 'application/json' } });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const d = await res.json();
    if (q) {
      const rows = d.results || d.coins || [];
      body.innerHTML = rows.length ? rows.map((r) => '<tr><td class="num">' + (r.rank != null ? r.rank : '—') + '</td><td><span class="coin-name"><a href="/coin.html?id=' + encodeURIComponent(r.id || '') + '">' + esc(r.name) + '</a><span class="sym">' + esc(r.symbol) + '</span></span></td><td colspan="4" class="muted">Open detail for live price</td></tr>').join('') : '<tr><td colspan="6" class="muted">No coins match that search. Try “bitcoin” or “eth”.</td></tr>';
      info.textContent = 'Search results'; prev.hidden = true; next.hidden = true; return;
    }
    prev.hidden = false; next.hidden = false;
    body.innerHTML = (d.coins || []).map(rowCoin).join('') || '<tr><td colspan="6" class="muted">No data right now.</td></tr>';
    info.textContent = 'Page ' + d.page + ' of ' + d.pages + ' · top ' + d.total + ' coins';
    prev.disabled = d.page <= 1; next.disabled = d.page >= d.pages;
  } catch (e) {
    body.innerHTML = '<tr><td colspan="6" class="muted">Live data is temporarily unavailable — please refresh in a moment.</td></tr>';
  }
}
$('#coins-search-form').addEventListener('submit', (ev) => { ev.preventDefault(); q = $('#coins-q').value.trim(); page = 1; loadCoins(); });
$('#coins-clear').addEventListener('click', () => { q = ''; $('#coins-q').value = ''; page = 1; loadCoins(); });
prev.addEventListener('click', () => { if (page > 1) { page -= 1; loadCoins(); } });
next.addEventListener('click', () => { page += 1; loadCoins(); });
loadCoins();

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
