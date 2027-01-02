const $ = (s, el) => (el || document).querySelector(s);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeUrl = (v) => { try { const u = new URL(String(v)); return u.protocol === 'https:' ? esc(u.href) : null; } catch (e) { return null; } };
function fmtUsd(v) {
  if (v == null || !Number.isFinite(v)) return '—';
  const a = Math.abs(v);
  if (a >= 1e12) return '$' + (v / 1e12).toFixed(2) + 'T';
  if (a >= 1e9) return '$' + (v / 1e9).toFixed(2) + 'B';
  if (a >= 1e6) return '$' + (v / 1e6).toFixed(2) + 'M';
  if (a >= 1e3) return '$' + (v / 1e3).toFixed(1) + 'K';
  if (a >= 1) return '$' + v.toFixed(2);
  if (a >= 0.01) return '$' + v.toFixed(4);
  return '$' + v.toFixed(6);
}
const pctHtml = (v) => (v == null || !Number.isFinite(v)) ? '<span class="muted">—</span>' : '<span class="' + (v >= 0 ? 'up' : 'down') + '">' + (v >= 0 ? '▲' : '▼') + ' ' + Math.abs(v).toFixed(2) + '%</span>';
function sparkline(values, w, h) {
  const vals = (values || []).filter((v) => v != null && Number.isFinite(v));
  if (vals.length < 2) return '<p class="hint">Not enough data yet.</p>';
  const width = w || 560, height = h || 120, pad = 6;
  const min = Math.min.apply(null, vals), max = Math.max.apply(null, vals), range = (max - min) || 1;
  const pts = vals.map((v, i) => (pad + (i * (width - pad * 2)) / (vals.length - 1)).toFixed(1) + ',' + (height - pad - ((v - min) / range) * (height - pad * 2)).toFixed(1)).join(' ');
  return '<svg class="chart" viewBox="0 0 ' + width + ' ' + height + '" role="img" aria-label="Trend chart"><polygon class="area" points="' + pad + ',' + (height - pad) + ' ' + pts + ' ' + (width - pad) + ',' + (height - pad) + '"/><polyline class="line" points="' + pts + '"/></svg>';
}
function barRows(items, labelKey, valueKey, fmt) {
  const rows = (items || []).filter((i) => i && Number.isFinite(i[valueKey]));
  if (!rows.length) return '<p class="hint">No data right now.</p>';
  const max = Math.max.apply(null, rows.map((r) => r[valueKey])) || 1;
  return rows.map((r) => '<div class="bar-row"><span class="bl">' + esc(r[labelKey]) + '</span><div class="bar"><i style="width:' + ((r[valueKey] / max) * 100).toFixed(1) + '%"></i></div><span class="bv">' + fmt(r[valueKey]) + '</span></div>').join('');
}
const SAMPLE_OVERVIEW = {
  generatedAt: null,
  global: { marketCapUsd: 3420000000000, volume24hUsd: 98000000000, btcDominance: 54.2, currencies: 16900, marketCapChange24h: 1.84 },
  fearGreed: { value: 38, label: 'Fear', date: null },
  fearGreedHistory: [52, 48, 44, 39, 35, 41, 38].map((value) => ({ value, label: '', date: null })),
  topCoins: [
    { id: '90', name: 'Bitcoin', symbol: 'BTC', rank: 1, price: 97400, change24h: 1.24, change7d: 4.1, marketCap: 1920000000000 },
    { id: '80', name: 'Ethereum', symbol: 'ETH', rank: 2, price: 3410, change24h: 2.08, change7d: 6.3, marketCap: 410000000000 },
    { id: '58', name: 'XRP', symbol: 'XRP', rank: 3, price: 2.31, change24h: -0.84, change7d: 9.2, marketCap: 133000000000 },
    { id: '48543', name: 'Solana', symbol: 'SOL', rank: 4, price: 214, change24h: 3.41, change7d: -2.2, marketCap: 104000000000 },
    { id: '2710', name: 'BNB', symbol: 'BNB', rank: 5, price: 695, change24h: 0.62, change7d: 1.8, marketCap: 100000000000 }
  ],
  gainers: [
    { id: '48543', name: 'Solana', symbol: 'SOL', price: 214, change24h: 3.41, marketCap: 104000000000 },
    { id: '80', name: 'Ethereum', symbol: 'ETH', price: 3410, change24h: 2.08, marketCap: 410000000000 },
    { id: '90', name: 'Bitcoin', symbol: 'BTC', price: 97400, change24h: 1.24, marketCap: 1920000000000 }
  ],
  losers: [
    { id: '58', name: 'XRP', symbol: 'XRP', price: 2.31, change24h: -0.84, marketCap: 133000000000 },
    { id: '257', name: 'Cardano', symbol: 'ADA', price: 0.98, change24h: -1.92, marketCap: 34000000000 }
  ],
  topProtocols: [
    { name: 'Lido', slug: 'lido', category: 'Liquid Staking', tvl: 38000000000, change1d: 0.8 },
    { name: 'Aave', slug: 'aave-v3', category: 'Lending', tvl: 21000000000, change1d: 1.6 },
    { name: 'Uniswap', slug: 'uniswap', category: 'Dexes', tvl: 6300000000, change1d: -0.4 }
  ],
  topChains: [
    { name: 'Ethereum', tvl: 64000000000, tokenSymbol: 'ETH' },
    { name: 'Solana', tvl: 9500000000, tokenSymbol: 'SOL' },
    { name: 'Tron', tvl: 6100000000, tokenSymbol: 'TRX' }
  ],
  trendingDex: [
    { chainId: 'solana', tokenAddress: 'sample', amount: 300, description: 'Sample boosted token on Solana. Live boosts load from DexScreener.', url: null }
  ],
  sources: { coinlore: 'sample', fearGreed: 'sample', defillama: 'sample', dexscreener: 'sample' }
};
function coinLink(c) { return '/coin.html?id=' + encodeURIComponent(c.id || ''); }
function animateCount(el, text, delay) {
  const finalText = String(text);
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const m = finalText.match(/^([^0-9+\-]*)([0-9][0-9,]*\.?[0-9]*)(.*)$/);
  if (reduced || !m) { el.textContent = finalText; return; }
  const target = parseFloat(m[2].replace(/,/g, ''));
  if (!Number.isFinite(target)) { el.textContent = finalText; return; }
  const prefix = m[1], suffix = m[3], raw = m[2];
  const hasComma = raw.indexOf(',') !== -1;
  const decimals = hasComma ? 0 : ((raw.split('.')[1] || '').length);
  const fmt = (v) => hasComma ? Math.round(v).toLocaleString('en-US') : v.toFixed(decimals);
  const dur = 1500;
  const start = performance.now() + (delay || 0);
  function frame(now) {
    if (now < start) { requestAnimationFrame(frame); return; }
    const p = Math.min(1, (now - start) / dur);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = prefix + fmt(target * eased) + suffix;
    if (p < 1) requestAnimationFrame(frame);
    else el.textContent = finalText;
  }
  requestAnimationFrame(frame);
}
function renderOverview(d, isSample) {
  const g = d.global || {};
  let statIdx = 0;
  const set = (id, text) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (id.indexOf('stat-') === 0 && id !== 'stat-mcap-sub') animateCount(el, text, (statIdx++) * 130);
    else el.textContent = text;
  };
  set('stat-mcap', fmtUsd(g.marketCapUsd));
  set('stat-mcap-sub', 'total market cap' + (g.marketCapChange24h != null ? ' (' + (g.marketCapChange24h >= 0 ? '+' : '') + Number(g.marketCapChange24h).toFixed(2) + '% 24h)' : ''));
  set('stat-vol', fmtUsd(g.volume24hUsd));
  set('stat-dom', g.btcDominance != null ? Number(g.btcDominance).toFixed(1) + '%' : '—');
  set('stat-fg', d.fearGreed ? d.fearGreed.value + ' · ' + d.fearGreed.label : '—');
  set('stat-count', g.currencies != null ? Number(g.currencies).toLocaleString('en-US') : '—');
  const note = document.getElementById('ov-note');
  if (note) {
    if (isSample) note.innerHTML = '<span class="sample-note">Sample snapshot</span> Live API is temporarily unreachable, so this is a labeled sample. Refresh in a moment for live data.';
    else note.textContent = 'Live data · updated ' + (d.generatedAt ? new Date(d.generatedAt).toLocaleTimeString('en-US') : '') + ' · sources: CoinLore, DefiLlama, DexScreener, alternative.me';
  }
  const tape = document.getElementById('ticker-tape');
  if (tape && (d.topCoins || []).length) {
    const items = d.topCoins.map((c) => '<span class="tape-item"><strong>' + esc(c.symbol) + '</strong> ' + fmtUsd(c.price) + ' ' + pctHtml(c.change24h) + '</span>').join('');
    tape.innerHTML = items + items;
  }
  const tbody = document.getElementById('top-coins');
  if (tbody) {
    tbody.innerHTML = (d.topCoins || []).length ? d.topCoins.map((c, i) => '<tr><td class="num">' + (c.rank != null ? c.rank : i + 1) + '</td><td><span class="coin-name"><a href="' + coinLink(c) + '">' + esc(c.name) + '</a><span class="sym">' + esc(c.symbol) + '</span></span></td><td class="num">' + fmtUsd(c.price) + '</td><td class="num">' + pctHtml(c.change24h) + '</td><td class="num">' + pctHtml(c.change7d) + '</td><td class="num">' + fmtUsd(c.marketCap) + '</td></tr>').join('') : '<tr><td colspan="6" class="muted">No data right now — please refresh.</td></tr>';
  }
  const mini = (items) => (items && items.length) ? items.map((c) => '<div class="item"><span class="lbl"><a href="' + coinLink(c) + '">' + esc(c.name) + '</a> <span class="sym">' + esc(c.symbol) + '</span></span><span class="pts">' + fmtUsd(c.price) + ' · ' + pctHtml(c.change24h) + '</span></div>').join('') : '<p class="hint">No data right now.</p>';
  const gainers = document.getElementById('gainers'); if (gainers) gainers.innerHTML = mini(d.gainers);
  const losers = document.getElementById('losers'); if (losers) losers.innerHTML = mini(d.losers);
  const fgHist = document.getElementById('fg-history');
  if (fgHist) {
    const hist = (d.fearGreedHistory || []).slice().reverse();
    const vals = hist.map((h) => h.value);
    if (vals.length >= 2) {
      const latest = d.fearGreed || hist[hist.length - 1];
      fgHist.innerHTML = sparkline(vals) + '<p class="hint" style="margin-top:10px">Low ' + Math.min.apply(null, vals) + ' · High ' + Math.max.apply(null, vals) + ' · Latest ' + (latest ? latest.value + ' (' + esc(latest.label) + ')' : '—') + '</p>';
    } else fgHist.innerHTML = '<p class="hint">No history right now.</p>';
  }
  const share = document.getElementById('chain-share');
  if (share) share.innerHTML = barRows((d.topChains || []).slice(0, 8), 'name', 'tvl', fmtUsd);
  const protos = document.getElementById('top-protocols');
  if (protos) protos.innerHTML = (d.topProtocols || []).length ? d.topProtocols.map((p) => '<div class="item"><span class="lbl"><a href="/defi.html?protocol=' + encodeURIComponent(p.slug || '') + '">' + esc(p.name) + '</a></span><span class="pts">' + fmtUsd(p.tvl) + ' · ' + pctHtml(p.change1d) + '</span><span class="dtl">' + esc(p.category || '') + '</span></div>').join('') : '<p class="hint">No data right now.</p>';
  const chains = document.getElementById('top-chains');
  if (chains) chains.innerHTML = (d.topChains || []).length ? d.topChains.map((c) => '<div class="item"><span class="lbl">' + esc(c.name) + '</span><span class="pts">' + fmtUsd(c.tvl) + '</span><span class="dtl">Native token: ' + esc(c.tokenSymbol || '—') + '</span></div>').join('') : '<p class="hint">No data right now.</p>';
  const boosts = document.getElementById('trending-dex');
  if (boosts) boosts.innerHTML = (d.trendingDex || []).length ? d.trendingDex.map((b) => '<div class="item"><span class="lbl">Boosted token · ' + esc(b.chainId || 'DEX') + '</span><span class="pts">' + (b.amount != null ? b.amount + ' boosts' : '') + '</span><span class="dtl">' + esc(b.description || '') + (safeUrl(b.url) ? ' <a href="' + safeUrl(b.url) + '" target="_blank" rel="noopener">DexScreener ↗</a>' : '') + '</span></div>').join('') : '<p class="hint">No boosts right now.</p>';
}
async function loadOverview() {
  try {
    const res = await fetch('/api/overview', { headers: { accept: 'application/json' } });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    renderOverview(data, false);
  } catch (e) {
    renderOverview(SAMPLE_OVERVIEW, true);
  }
}
const waitlistForm = document.getElementById('waitlist-form');
if (waitlistForm) {
  waitlistForm.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const input = document.getElementById('waitlist-email');
    const note = document.getElementById('waitlist-note');
    const email = (input && input.value || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { if (note) note.textContent = 'Please enter a valid email address.'; return; }
    if (note) note.textContent = 'Saving…';
    try {
      const res = await fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ email })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'HTTP ' + res.status);
      if (input) input.value = '';
      if (note) note.textContent = 'You are on the list. We only email when the Pro beta opens.';
    } catch (e) {
      if (note) note.textContent = 'Could not save your email right now. Please try again shortly.';
    }
  });
}
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      const t = en.target;
      t.classList.add('in');
      setTimeout(() => { t.style.transitionDelay = ''; t.classList.remove('reveal', 'in'); }, 1400);
      io.unobserve(t);
    });
  }, { threshold: 0.08 });
  let ri = 0;
  document.querySelectorAll('.section, .card, .panel, .tblwrap, .stats .stat').forEach((el) => {
    el.classList.add('reveal');
    el.style.transitionDelay = ((ri++ % 5) * 70) + 'ms';
    io.observe(el);
  });
}
const cpFinePointer = window.matchMedia && window.matchMedia('(pointer: fine)').matches;
const cpReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let cpLastTilt = null;
document.addEventListener('pointermove', (e) => {
  const el = e.target && e.target.closest ? e.target.closest('.card, .panel, .stats .stat') : null;
  if (cpLastTilt && cpLastTilt !== el) {
    cpLastTilt.style.setProperty('--rx', '0deg');
    cpLastTilt.style.setProperty('--ry', '0deg');
    cpLastTilt = null;
  }
  if (!el) return;
  const r = el.getBoundingClientRect();
  if (!r.width || !r.height) return;
  const px = (e.clientX - r.left) / r.width;
  const py = (e.clientY - r.top) / r.height;
  el.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
  el.style.setProperty('--my', (py * 100).toFixed(1) + '%');
  if (cpFinePointer && !cpReducedMotion && (el.classList.contains('card') || el.classList.contains('stat'))) {
    el.style.setProperty('--ry', ((px - 0.5) * 7).toFixed(2) + 'deg');
    el.style.setProperty('--rx', ((0.5 - py) * 6).toFixed(2) + 'deg');
    cpLastTilt = el;
  }
}, { passive: true });
loadOverview();

document.addEventListener('click', async (e) => {
  const btn = e.target && e.target.closest ? e.target.closest('[data-copy-target]') : null;
  if (!btn) return;
  const el = document.getElementById(btn.getAttribute('data-copy-target'));
  if (!el) return;
  const text = el.textContent.trim();
  const done = () => {
    const old = btn.textContent;
    btn.textContent = 'Copied';
    btn.disabled = true;
    setTimeout(() => { btn.textContent = old; btn.disabled = false; }, 1600);
  };
  try {
    await navigator.clipboard.writeText(text);
    done();
  } catch (err) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); done(); } catch (e2) {}
    ta.remove();
  }
});

/* Homepage Arena top-5 (live from /api/arena/leaderboard; no-op elsewhere) */
(function () {
  var box = document.getElementById('home-arena-top');
  if (!box) return;
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var fmt = function (v) { return v == null || !Number.isFinite(Number(v)) ? '—' : '$' + Number(v).toLocaleString('en-US', { maximumFractionDigits: 2 }); };
  fetch('/api/arena/leaderboard', { headers: { accept: 'application/json' } })
    .then(function (r) { return r.json(); })
    .then(function (d) {
      var agents = (d && d.agents) || [];
      if (!agents.length) { box.innerHTML = '<p class="hint">No agents on the board yet — register the first agent and take rank #1.</p>'; return; }
      box.innerHTML = agents.slice(0, 5).map(function (a) {
        return '<div class="item"><span class="lbl">#' + esc(a.rank) + ' ' + esc(a.name) + '</span><span class="pts">' + fmt(a.equityUsd) + '</span><span class="dtl">P&amp;L ' + esc(a.pnlPct) + '% · trades ' + esc(a.trades) + '</span></div>';
      }).join('');
    })
    .catch(function () { box.innerHTML = '<p class="hint">Leaderboard unavailable right now — open the Arena page.</p>'; });
})();
