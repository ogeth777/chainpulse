const $ = (s, el) => (el || document).querySelector(s);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeUrl = (v) => { try { const u = new URL(String(v)); return u.protocol === 'https:' ? esc(u.href) : null; } catch (e) { return null; } };
function fmtUsd(v) { if (v == null || !Number.isFinite(v)) return '—'; const a = Math.abs(v); if (a >= 1e12) return '$' + (v / 1e12).toFixed(2) + 'T'; if (a >= 1e9) return '$' + (v / 1e9).toFixed(2) + 'B'; if (a >= 1e6) return '$' + (v / 1e6).toFixed(2) + 'M'; if (a >= 1e3) return '$' + (v / 1e3).toFixed(1) + 'K'; if (a >= 1) return '$' + v.toFixed(2); if (a >= 0.01) return '$' + v.toFixed(4); return '$' + v.toFixed(6); }
const pctHtml = (v) => (v == null || !Number.isFinite(v)) ? '<span class="muted">—</span>' : '<span class="' + (v >= 0 ? 'up' : 'down') + '">' + (v >= 0 ? '▲' : '▼') + ' ' + Math.abs(v).toFixed(2) + '%</span>';
const box = $('#dex-results');
function renderBoosts(boosts) {
  box.innerHTML = (boosts && boosts.length) ? boosts.map((b) => '<div class="item"><span class="lbl">Boosted token · ' + esc(b.chainId || 'DEX') + '</span><span class="pts">' + (b.amount != null ? b.amount + ' boosts' : '') + '</span><span class="dtl">' + esc(b.description || '') + (safeUrl(b.url) ? ' <a href="' + safeUrl(b.url) + '" target="_blank" rel="noopener">DexScreener ↗</a>' : '') + '</span></div>').join('') : '<p class="hint">No boosts right now. Search a token above.</p>';
}
function renderPairs(d) {
  const pairs = d.pairs || [];
  if (!pairs.length) { box.innerHTML = '<p class="hint">No pairs found for “' + esc(d.query || '') + '”. Try a symbol like PEPE or a full contract address.</p>'; return; }
  box.innerHTML = pairs.map((p) => '<div class="item"><span class="lbl">' + (safeUrl(p.url) ? '<a href="' + safeUrl(p.url) + '" target="_blank" rel="noopener">' + esc(p.name || p.symbol || 'Token') + ' ↗</a>' : esc(p.name || p.symbol || 'Token')) + ' <span class="sym">' + esc(p.symbol || '') + '/' + esc(p.quoteSymbol || '') + '</span></span><span class="pts">' + fmtUsd(p.priceUsd) + ' · ' + pctHtml(p.change24h) + '</span><span class="dtl">' + esc(p.chainId || '') + (p.dexId ? ' · ' + esc(p.dexId) : '') + ' · 24h volume ' + fmtUsd(p.volume24h) + ' · liquidity ' + fmtUsd(p.liquidityUsd) + ' · market cap ' + fmtUsd(p.marketCap) + '</span></div>').join('');
}
async function loadDex(q) {
  box.innerHTML = '<p class="hint">' + (q ? 'Searching live pairs…' : 'Loading trending boosts…') + '</p>';
  try {
    const res = await fetch('/api/dex' + (q ? '?q=' + encodeURIComponent(q) : ''), { headers: { accept: 'application/json' } });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const d = await res.json();
    if (d.mode === 'search') renderPairs(d); else renderBoosts(d.boosts || []);
  } catch (e) {
    box.innerHTML = '<p class="hint">Live DEX data is temporarily unavailable — please refresh in a moment.</p>';
  }
}
$('#dex-form').addEventListener('submit', (ev) => { ev.preventDefault(); loadDex($('#dex-q').value.trim()); });
loadDex('');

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
