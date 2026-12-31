const $ = (s, el) => (el || document).querySelector(s);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function fmtUsd(v) { if (v == null || !Number.isFinite(v)) return '—'; const a = Math.abs(v); if (a >= 1e12) return '$' + (v / 1e12).toFixed(2) + 'T'; if (a >= 1e9) return '$' + (v / 1e9).toFixed(2) + 'B'; if (a >= 1e6) return '$' + (v / 1e6).toFixed(2) + 'M'; if (a >= 1e3) return '$' + (v / 1e3).toFixed(1) + 'K'; if (a >= 1) return '$' + v.toFixed(2); if (a >= 0.01) return '$' + v.toFixed(4); return '$' + v.toFixed(6); }
const pctHtml = (v) => (v == null || !Number.isFinite(v)) ? '<span class="muted">—</span>' : '<span class="' + (v >= 0 ? 'up' : 'down') + '">' + (v >= 0 ? '▲' : '▼') + ' ' + Math.abs(v).toFixed(2) + '%</span>';
function sparkline(values, w, h) { const vals = (values || []).filter((v) => v != null && Number.isFinite(v)); if (vals.length < 2) return '<p class="hint">Not enough data yet.</p>'; const width = w || 560, height = h || 120, pad = 6; const min = Math.min.apply(null, vals), max = Math.max.apply(null, vals), range = (max - min) || 1; const pts = vals.map((v, i) => (pad + (i * (width - pad * 2)) / (vals.length - 1)).toFixed(1) + ',' + (height - pad - ((v - min) / range) * (height - pad * 2)).toFixed(1)).join(' '); return '<svg class="chart" viewBox="0 0 ' + width + ' ' + height + '" role="img" aria-label="Sentiment chart"><polygon class="area" points="' + pad + ',' + (height - pad) + ' ' + pts + ' ' + (width - pad) + ',' + (height - pad) + '"/><polyline class="line" points="' + pts + '"/></svg>'; }
function kv(label, val) { return '<div><span>' + label + '</span><strong>' + esc(val) + '</strong></div>'; }
async function loadSentiment() {
  try {
    const res = await fetch('/api/sentiment?limit=31', { headers: { accept: 'application/json' } });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const d = await res.json();
    const cur = d.current || (d.history && d.history[0]) || null;
    const hist = (d.history || []).slice().reverse();
    const vals = hist.map((x) => x.value);
    const valEl = $('#fg-value'), labelEl = $('#fg-label');
    if (cur) {
      valEl.textContent = cur.value;
      valEl.style.color = cur.value < 25 ? 'var(--red)' : cur.value < 45 ? 'var(--amber)' : cur.value < 55 ? '#a3e635' : cur.value < 75 ? 'var(--cyan)' : 'var(--violet)';
      labelEl.textContent = cur.label + ' · now';
    } else { valEl.textContent = '—'; labelEl.textContent = 'No live value right now.'; }
    const histEl = $('#fg-history');
    if (histEl) histEl.innerHTML = vals.length >= 2 ? sparkline(vals, 760, 160) + '<p class="hint" style="margin-top:10px">Low ' + Math.min.apply(null, vals) + ' · High ' + Math.max.apply(null, vals) + ' · Range over 31 days</p>' : '<p class="hint">No history right now.</p>';
    const g = d.global || {};
    const stats = $('#sentiment-stats');
    if (stats) stats.innerHTML = kv('BTC dominance', g.btcDominance != null ? Number(g.btcDominance).toFixed(1) + '%' : '—') + kv('Total market cap', fmtUsd(g.marketCapUsd)) + kv('24h volume', fmtUsd(g.volume24hUsd)) + kv('Currencies tracked', g.currencies != null ? Number(g.currencies).toLocaleString('en-US') : '—');
  } catch (e) {
    const labelEl = $('#fg-label'); if (labelEl) labelEl.textContent = 'Live sentiment is temporarily unavailable — please refresh in a moment.';
    const v = $('#fg-value'); if (v) v.textContent = '—';
  }
}
loadSentiment();
