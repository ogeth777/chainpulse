const $ = (s, el) => (el || document).querySelector(s);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeUrl = (v) => { try { const u = new URL(String(v)); return u.protocol === 'https:' ? esc(u.href) : null; } catch (e) { return null; } };
function fmtUsd(v) { if (v == null || !Number.isFinite(v)) return '—'; const a = Math.abs(v); if (a >= 1e12) return '$' + (v / 1e12).toFixed(2) + 'T'; if (a >= 1e9) return '$' + (v / 1e9).toFixed(2) + 'B'; if (a >= 1e6) return '$' + (v / 1e6).toFixed(2) + 'M'; if (a >= 1e3) return '$' + (v / 1e3).toFixed(1) + 'K'; if (a >= 1) return '$' + v.toFixed(2); if (a >= 0.01) return '$' + v.toFixed(4); return '$' + v.toFixed(6); }
const pctHtml = (v) => (v == null || !Number.isFinite(v)) ? '<span class="muted">—</span>' : '<span class="' + (v >= 0 ? 'up' : 'down') + '">' + (v >= 0 ? '▲' : '▼') + ' ' + Math.abs(v).toFixed(2) + '%</span>';
function sparkline(values, w, h) { const vals = (values || []).filter((v) => v != null && Number.isFinite(v)); if (vals.length < 2) return '<p class="hint">Not enough data yet.</p>'; const width = w || 560, height = h || 120, pad = 6; const min = Math.min.apply(null, vals), max = Math.max.apply(null, vals), range = (max - min) || 1; const pts = vals.map((v, i) => (pad + (i * (width - pad * 2)) / (vals.length - 1)).toFixed(1) + ',' + (height - pad - ((v - min) / range) * (height - pad * 2)).toFixed(1)).join(' '); return '<svg class="chart" viewBox="0 0 ' + width + ' ' + height + '" role="img" aria-label="Price chart"><polygon class="area" points="' + pad + ',' + (height - pad) + ' ' + pts + ' ' + (width - pad) + ',' + (height - pad) + '"/><polyline class="line" points="' + pts + '"/></svg>'; }
const root = $('#coin-root');
const id = new URLSearchParams(location.search).get('id');
function kv(label, val) { return '<div><span>' + label + '</span><strong>' + esc(val) + '</strong></div>'; }
function fmtInt(v) { return v == null ? '—' : Number(v).toLocaleString('en-US'); }
function pctText(v) { return v == null || !Number.isFinite(v) ? '—' : (v >= 0 ? '+' : '') + Number(v).toFixed(2) + '%'; }
async function loadCoin() {
  if (!id) { root.innerHTML = '<div class="empty">No coin specified.<br><a class="btn" href="/coins.html" style="margin-top:14px">Browse coins</a></div>'; return; }
  root.innerHTML = '<p class="hint">Loading live coin data…</p>';
  try {
    const res = await fetch('/api/coin?id=' + encodeURIComponent(id), { headers: { accept: 'application/json' } });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const c = await res.json();
    const hist = (c.history || []).map((x) => x.close);
    const links = [['Website', c.links && c.links.website], ['Explorer', c.links && c.links.explorer], ['Twitter / X', c.links && c.links.twitter], ['Reddit', c.links && c.links.reddit], ['Source code', c.links && c.links.sourceCode]].filter((x) => x[1]);
    const wlKey = 'chainpulse.watchlist.v1';
    let wl = []; try { wl = JSON.parse(localStorage.getItem(wlKey) || '[]'); } catch (e) {}
    const inWl = wl.includes(c.id);
    root.innerHTML =
      '<p><a href="/coins.html">← All coins</a></p>' +
      '<div class="coin-head" style="margin-top:10px"><h1>' + esc(c.name) + '</h1><span class="pilltag">' + esc(c.symbol) + '</span>' + (c.rank != null ? '<span class="pilltag">Rank #' + c.rank + '</span>' : '') + (c.type ? '<span class="pilltag">' + esc(c.type) + '</span>' : '') + '</div>' +
      '<div class="bigprice" style="margin-top:12px">' + fmtUsd(c.price) + ' <span style="font-size:1rem">' + pctHtml(c.change24h) + '</span></div>' +
      (c.description ? '<p style="color:var(--muted);line-height:1.65;max-width:760px;margin-top:14px">' + esc(c.description) + '</p>' : '') +
      '<div class="panel"><h3>Price — last 30 days</h3>' + (hist.length >= 2 ? sparkline(hist, 760, 180) : '<p class="hint">History unavailable right now.</p>') + '</div>' +
      '<div class="kv">' +
      kv('Market cap', fmtUsd(c.marketCap)) + kv('24h volume', fmtUsd(c.volume24h)) + kv('Rank', c.rank != null ? '#' + c.rank : '—') +
      kv('1h change', pctText(c.change1h)) + kv('24h change', pctText(c.change24h)) + kv('7d change', pctText(c.change7d)) + kv('30d change', pctText(c.change30d)) +
      kv('Circulating supply', fmtInt(c.circulatingSupply)) + kv('Total supply', fmtInt(c.totalSupply)) + kv('Max supply', c.maxSupply != null ? fmtInt(c.maxSupply) : 'No cap (∞)') +
      kv('ATH price', fmtUsd(c.athPrice)) + kv('From ATH', c.percentFromAth != null ? Number(c.percentFromAth).toFixed(1) + '%' : '—') +
      kv('Hash algorithm', c.hashAlgorithm || '—') + kv('Status', c.isActive == null ? '—' : (c.isActive ? 'Active' : 'Inactive')) +
      '</div>' +
      (c.tags && c.tags.length ? '<div style="margin-top:20px">' + c.tags.map((t) => '<span class="pilltag">' + esc(t) + '</span>').join('') + '</div>' : '') +
      '<div class="cta">' + links.map((l) => safeUrl(l[1]) ? '<a class="btn small" href="' + safeUrl(l[1]) + '" target="_blank" rel="noopener">' + esc(l[0]) + ' ↗</a>' : '').join('') + '<button class="btn small" id="wl-toggle" type="button">' + (inWl ? 'In watchlist ✓' : 'Add to watchlist') + '</button></div>';
    const btn = $('#wl-toggle');
    if (btn) btn.addEventListener('click', () => { let list = []; try { list = JSON.parse(localStorage.getItem(wlKey) || '[]'); } catch (e) {} if (list.includes(c.id)) { list = list.filter((x) => x !== c.id); btn.textContent = 'Add to watchlist'; } else { list.push(c.id); btn.textContent = 'In watchlist ✓'; } try { localStorage.setItem(wlKey, JSON.stringify(list)); } catch (e) {} });
  } catch (e) {
    root.innerHTML = '<div class="empty">Could not load “' + esc(id) + '” right now.<br>The id may be invalid (CoinLore IDs are numeric, e.g. <code>90</code>), or live data is temporarily unavailable.<br><a class="btn" href="/coins.html" style="margin-top:14px">Browse coins</a></div>';
  }
}
loadCoin();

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
