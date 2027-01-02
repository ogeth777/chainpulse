const $ = (s, el) => (el || document).querySelector(s);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeUrl = (v) => { try { const u = new URL(String(v)); return u.protocol === 'https:' ? esc(u.href) : null; } catch (e) { return null; } };
function fmtUsd(v) { if (v == null || !Number.isFinite(v)) return '—'; const a = Math.abs(v); if (a >= 1e12) return '$' + (v / 1e12).toFixed(2) + 'T'; if (a >= 1e9) return '$' + (v / 1e9).toFixed(2) + 'B'; if (a >= 1e6) return '$' + (v / 1e6).toFixed(2) + 'M'; if (a >= 1e3) return '$' + (v / 1e3).toFixed(1) + 'K'; if (a >= 1) return '$' + v.toFixed(2); if (a >= 0.01) return '$' + v.toFixed(4); return '$' + v.toFixed(6); }
const pctHtml = (v) => (v == null || !Number.isFinite(v)) ? '<span class="muted">—</span>' : '<span class="' + (v >= 0 ? 'up' : 'down') + '">' + (v >= 0 ? '▲' : '▼') + ' ' + Math.abs(v).toFixed(2) + '%</span>';
function sparkline(values, w, h) { const vals = (values || []).filter((v) => v != null && Number.isFinite(v)); if (vals.length < 2) return '<p class="hint">Not enough data yet.</p>'; const width = w || 560, height = h || 120, pad = 6; const min = Math.min.apply(null, vals), max = Math.max.apply(null, vals), range = (max - min) || 1; const pts = vals.map((v, i) => (pad + (i * (width - pad * 2)) / (vals.length - 1)).toFixed(1) + ',' + (height - pad - ((v - min) / range) * (height - pad * 2)).toFixed(1)).join(' '); return '<svg class="chart" viewBox="0 0 ' + width + ' ' + height + '" role="img" aria-label="TVL chart"><polygon class="area" points="' + pad + ',' + (height - pad) + ' ' + pts + ' ' + (width - pad) + ',' + (height - pad) + '"/><polyline class="line" points="' + pts + '"/></svg>'; }
function barRows(items, labelKey, valueKey, fmt) { const rows = (items || []).filter((i) => i && Number.isFinite(i[valueKey])); if (!rows.length) return '<p class="hint">No data right now.</p>'; const max = Math.max.apply(null, rows.map((r) => r[valueKey])) || 1; return rows.map((r) => '<div class="bar-row"><span class="bl">' + esc(r[labelKey]) + '</span><div class="bar"><i style="width:' + ((r[valueKey] / max) * 100).toFixed(1) + '%"></i></div><span class="bv">' + fmt(r[valueKey]) + '</span></div>').join(''); }
async function loadDefi() {
  try {
    const res = await fetch('/api/defi?limit=100', { headers: { accept: 'application/json' } });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const d = await res.json();
    const cats = $('#defi-categories');
    if (cats) cats.innerHTML = barRows(d.categories || [], 'category', 'tvl', fmtUsd);
    const protos = $('#top-protocols');
    if (protos) protos.innerHTML = (d.protocols || []).length ? d.protocols.map((p) => '<div class="item"><span class="lbl"><a href="/defi.html?protocol=' + encodeURIComponent(p.slug || '') + '">' + esc(p.name) + '</a></span><span class="pts">' + fmtUsd(p.tvl) + ' · ' + pctHtml(p.change1d) + '</span><span class="dtl">' + esc(p.category || '') + ' · ' + (p.chains || 0) + ' chains · 7d ' + pctHtml(p.change7d) + '</span></div>').join('') : '<p class="hint">No data right now.</p>';
    const chains = $('#top-chains');
    if (chains) chains.innerHTML = (d.chains || []).length ? d.chains.map((c) => '<div class="item"><span class="lbl">' + esc(c.name) + '</span><span class="pts">' + fmtUsd(c.tvl) + '</span><span class="dtl">Native token: ' + esc(c.tokenSymbol || '—') + '</span></div>').join('') : '<p class="hint">No data right now.</p>';
  } catch (e) {
    ['defi-categories', 'top-protocols', 'top-chains'].forEach((id2) => { const el = document.getElementById(id2); if (el) el.innerHTML = '<p class="hint">Live DeFi data is temporarily unavailable — please refresh in a moment.</p>'; });
  }
}
async function renderProtocol(slug) {
  const sec = $('#protocol-detail-sec'), box = $('#protocol-detail');
  if (!sec || !box) return;
  sec.hidden = false; box.innerHTML = '<p class="hint">Loading protocol…</p>';
  try {
    const res = await fetch('/api/protocol?slug=' + encodeURIComponent(slug), { headers: { accept: 'application/json' } });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const p = await res.json();
    box.innerHTML =
      '<h2 style="margin-bottom:4px">' + esc(p.name || slug) + '</h2>' +
      '<span class="pilltag">' + esc(p.category || 'DeFi') + '</span>' +
      '<div class="bigprice" style="margin-top:10px">' + fmtUsd(p.tvl) + ' <span style="font-size:1rem">' + pctHtml(p.change1d) + ' <span class="muted">24h</span> · 7d ' + pctHtml(p.change7d) + '</span></div>' +
      (p.description ? '<p style="color:var(--muted);line-height:1.65;margin-top:12px;max-width:760px">' + esc(p.description) + '</p>' : '') +
      '<div class="panel" style="margin-top:18px"><h3>TVL history</h3>' + sparkline((p.series || []).map((s) => s.tvl), 760, 180) + '</div>' +
      '<h3 style="margin-top:22px">TVL by chain</h3>' + barRows(p.chains || [], 'chain', 'tvl', fmtUsd) +
      (safeUrl(p.url) ? '<div class="cta"><a class="btn small" href="' + safeUrl(p.url) + '" target="_blank" rel="noopener">Protocol website ↗</a></div>' : '');
  } catch (e) {
    box.innerHTML = '<p class="hint">Could not load protocol “' + esc(slug) + '”. Check the slug (for example <code>lido</code> or <code>aave-v3</code>) or try again in a moment.</p>';
  }
}
$('#protocol-form').addEventListener('submit', (ev) => { ev.preventDefault(); const v = $('#protocol-q').value.trim().toLowerCase(); if (v) location.href = '/defi.html?protocol=' + encodeURIComponent(v); });
const slugParam = new URLSearchParams(location.search).get('protocol');
if (slugParam) renderProtocol(slugParam);
loadDefi();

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
