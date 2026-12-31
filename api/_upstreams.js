const UA = 'ChainPulse/1.0 (+https://chainpulse.vercel.app)';
const cache = new Map();
async function fetchJson(url, ttlMs = 120000) {
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < ttlMs) return hit.data;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const res = await fetch(url, { signal: controller.signal, headers: { 'user-agent': UA, accept: 'application/json' } });
    if (!res.ok) throw new Error('Upstream ' + res.status + ' ' + url);
    const data = await res.json();
    cache.set(url, { at: Date.now(), data });
    return data;
  } finally { clearTimeout(timer); }
}
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const cleanId = (id) => { const v = String(id || '').trim().toLowerCase(); if (!/^[a-z0-9][a-z0-9-]*$/.test(v)) throw new Error('Invalid coin id'); return v; };
const cleanSlug = (slug) => { const v = String(slug || '').trim().toLowerCase(); if (!/^[a-z0-9][a-z0-9-_]*$/.test(v)) throw new Error('Invalid protocol slug'); return v; };
function mapTicker(t) {
  const q = (t && t.quotes && t.quotes.USD) || {};
  return { id: t.id, name: t.name, symbol: t.symbol, rank: t.rank ?? null,
    price: num(q.price), change1h: num(q.percent_change_1h), change24h: num(q.percent_change_24h),
    change7d: num(q.percent_change_7d), change30d: num(q.percent_change_30d),
    marketCap: num(q.market_cap), volume24h: num(q.volume_24h),
    athPrice: num(q.ath_price), athDate: q.ath_date || null, percentFromAth: num(q.percent_from_price_ath),
    circulatingSupply: num(t.circulating_supply), totalSupply: num(t.total_supply), maxSupply: num(t.max_supply) || null };
}
async function getGlobal() {
  const g = await fetchJson('https://api.coinpaprika.com/v1/global', 60000);
  return { marketCapUsd: num(g.market_cap_usd), volume24hUsd: num(g.volume_24h_usd), btcDominance: num(g.btc_dominance_percentage), currencies: num(g.cryptocurrencies_number), marketCapChange24h: num(g.market_cap_change_24h), updatedAt: g.last_updated ? new Date(g.last_updated * 1000).toISOString() : null };
}
async function getTopTickers(limit = 10) {
  const n = Math.min(Math.max(parseInt(limit, 10) || 10, 1), 100);
  const rows = await fetchJson('https://api.coinpaprika.com/v1/tickers?limit=' + n + '&sort=market_cap&order=desc', 60000);
  return (Array.isArray(rows) ? rows : []).map(mapTicker);
}
async function getCoinsPage(page = 1, size = 25) {
  const all = await getTopTickers(100);
  const sz = Math.min(Math.max(parseInt(size, 10) || 25, 5), 100);
  const pages = Math.max(1, Math.ceil(all.length / sz));
  const p = Math.min(Math.max(parseInt(page, 10) || 1, 1), pages);
  return { page: p, pages, size: sz, total: all.length, coins: all.slice((p - 1) * sz, p * sz) };
}
async function searchCoins(query) {
  const q = String(query || '').trim(); if (!q) return [];
  const d = await fetchJson('https://api.coinpaprika.com/v1/search?q=' + encodeURIComponent(q) + '&c=currencies&limit=20', 60000);
  const arr = Array.isArray(d) ? d : (d.currencies || d.coins || d.results || []);
  return (Array.isArray(arr) ? arr : []).slice(0, 20).map((c) => ({ id: c.id, name: c.name, symbol: c.symbol, rank: c.rank ?? null, isActive: c.is_active ?? null }));
}
async function getCoin(id) {
  const cid = cleanId(id);
  const r = await Promise.allSettled([
    fetchJson('https://api.coinpaprika.com/v1/tickers/' + cid, 60000),
    fetchJson('https://api.coinpaprika.com/v1/coins/' + cid, 600000),
    fetchJson('https://api.coinpaprika.com/v1/tickers/' + cid + '/historical?limit=30&interval=1d', 300000)
  ]);
  if (r[0].status !== 'fulfilled') throw new Error('Coin not found or upstream unavailable');
  const info = r[1].status === 'fulfilled' ? r[1].value : {};
  const links = info.links || {};
  const first = (a) => (Array.isArray(a) && a.length ? a[0] : null);
  const history = r[2].status === 'fulfilled' && Array.isArray(r[2].value) ? r[2].value.map((h) => ({ date: h.timestamp, close: num(h.close) })).filter((h) => h.close != null) : [];
  return { ...mapTicker(r[0].value), description: info.description || '', tags: (info.tags || []).map((t) => t.name).filter(Boolean), type: info.type || null, isActive: info.is_active ?? null, hashAlgorithm: info.hash_algorithm || null, links: { website: first(links.website), explorer: first(links.explorer), twitter: first(links.twitter), reddit: first(links.reddit), sourceCode: first(links.source_code) }, history };
}
async function getFearGreed(limit = 31) {
  const n = Math.min(Math.max(parseInt(limit, 10) || 31, 1), 365);
  const d = await fetchJson('https://api.alternative.me/fng/?limit=' + n + '&format=json', 300000);
  const rows = (d.data || []).map((r) => ({ value: num(parseInt(r.value, 10)), label: r.value_classification, date: r.timestamp ? new Date(Number(r.timestamp) * 1000).toISOString() : null }));
  return { current: rows[0] || null, history: rows };
}
async function getProtocolsTop(limit = 100) {
  const n = Math.min(Math.max(parseInt(limit, 10) || 100, 1), 200);
  const rows = await fetchJson('https://api.llama.fi/protocols', 300000);
  return (Array.isArray(rows) ? rows : []).filter((p) => num(p.tvl) > 0).sort((a, b) => b.tvl - a.tvl).slice(0, n).map((p) => ({ name: p.name, slug: p.slug, symbol: p.symbol || '', category: p.category || '', chains: Array.isArray(p.chains) ? p.chains.length : 0, tvl: num(p.tvl), change1d: num(p.change_1d), change7d: num(p.change_7d), url: p.url || null }));
}
async function getChainsTop(limit = 12) {
  const n = Math.min(Math.max(parseInt(limit, 10) || 12, 1), 100);
  const rows = await fetchJson('https://api.llama.fi/v2/chains', 300000);
  return (Array.isArray(rows) ? rows : []).filter((c) => num(c.tvl) > 0).sort((a, b) => b.tvl - a.tvl).slice(0, n).map((c) => ({ name: c.name, tvl: num(c.tvl), tokenSymbol: c.tokenSymbol || '', chainId: c.chainId ?? null }));
}
async function getCategoryTotals(limit = 8) {
  const n = Math.min(Math.max(parseInt(limit, 10) || 8, 1), 25);
  const rows = await fetchJson('https://api.llama.fi/protocols', 300000);
  const byCat = new Map();
  for (const p of Array.isArray(rows) ? rows : []) {
    const tvl = num(p.tvl); const cat = (p.category || 'Other').trim() || 'Other';
    if (!tvl || tvl <= 0) continue;
    const cur = byCat.get(cat) || { category: cat, tvl: 0, protocols: 0 };
    cur.tvl += tvl; cur.protocols += 1; byCat.set(cat, cur);
  }
  return [...byCat.values()].sort((a, b) => b.tvl - a.tvl).slice(0, n);
}
async function getProtocol(slug) {
  const s = cleanSlug(slug);
  const d = await fetchJson('https://api.llama.fi/protocol/' + s, 300000);
  const seriesRaw = Array.isArray(d.tvl) ? d.tvl : [];
  const pctBetween = (daysBack) => { if (seriesRaw.length <= daysBack) return null; const last = seriesRaw[seriesRaw.length - 1]?.tvl; const prev = seriesRaw[seriesRaw.length - 1 - daysBack]?.tvl; if (!num(last) || !num(prev)) return null; return ((last - prev) / prev) * 100; };
  const step = Math.max(1, Math.floor(seriesRaw.length / 120));
  const series = seriesRaw.filter((_, i) => i % step === 0 || i === seriesRaw.length - 1).map((p) => ({ date: p.date ? new Date(p.date * 1000).toISOString() : null, tvl: num(p.tvl) }));
  const chainTvls = Object.entries(d.currentChainTvls || {}).map(([chain, tvl]) => ({ chain, tvl: num(tvl) })).filter((c) => c.tvl > 0).sort((a, b) => b.tvl - a.tvl).slice(0, 10);
  return { name: d.name, slug: d.slug, symbol: d.slug || '', category: d.category || '', description: d.description || '', url: d.url || null, tvl: num(seriesRaw[seriesRaw.length - 1]?.tvl), change1d: pctBetween(1), change7d: pctBetween(7), chains: chainTvls, series };
}
function mapPair(p) { return { chainId: p.chainId, dexId: p.dexId, url: p.url, symbol: p.baseToken?.symbol, name: p.baseToken?.name, tokenAddress: p.baseToken?.address, quoteSymbol: p.quoteToken?.symbol, priceUsd: num(parseFloat(p.priceUsd)), change24h: num(p.priceChange?.h24), volume24h: num(p.volume?.h24), liquidityUsd: num(p.liquidity?.usd), marketCap: num(p.marketCap), fdv: num(p.fdv) }; }
async function dexSearch(query) {
  const q = String(query || '').trim();
  if (q) { const d = await fetchJson('https://api.dexscreener.com/latest/dex/search/v1?q=' + encodeURIComponent(q), 60000); return { mode: 'search', query: q, pairs: (d.pairs || []).slice(0, 30).map(mapPair) }; }
  const d = await fetchJson('https://api.dexscreener.com/token-boosts/latest/v1', 60000);
  const boosts = (Array.isArray(d) ? d : []).slice(0, 12).map((b) => ({ chainId: b.chainId, tokenAddress: b.tokenAddress, amount: num(b.amount), icon: b.icon || null, description: (b.description || '').slice(0, 160), url: b.url || null }));
  return { mode: 'boosts', query: '', pairs: [], boosts };
}
async function getOverview() {
  const settled = await Promise.allSettled([getGlobal(), getTopTickers(10), getFearGreed(14), getProtocolsTop(8), getChainsTop(6), dexSearch(''), getTopTickers(100)]);
  const val = (i, fb) => (settled[i].status === 'fulfilled' ? settled[i].value : fb);
  const dex = val(5, { boosts: [] });
  const fg = val(2, { current: null, history: [] });
  const mini = (c) => ({ id: c.id, name: c.name, symbol: c.symbol, price: c.price, change24h: c.change24h, marketCap: c.marketCap });
  const hundred = val(6, []).filter((c) => c.change24h != null);
  const gainers = [...hundred].sort((a, b) => b.change24h - a.change24h).slice(0, 5).map(mini);
  const losers = [...hundred].sort((a, b) => a.change24h - b.change24h).slice(0, 5).map(mini);
  return { generatedAt: new Date().toISOString(), global: val(0, null), fearGreed: fg?.current || null, fearGreedHistory: fg?.history || [], topCoins: val(1, []), gainers, losers, topProtocols: val(3, []), topChains: val(4, []), trendingDex: dex.boosts || [], sources: { coinpaprika: settled[0].status === 'fulfilled' && settled[1].status === 'fulfilled' ? 'ok' : 'error', fearGreed: settled[2].status === 'fulfilled' ? 'ok' : 'error', defillama: settled[3].status === 'fulfilled' && settled[4].status === 'fulfilled' ? 'ok' : 'error', dexscreener: settled[5].status === 'fulfilled' ? 'ok' : 'error' } };
}
module.exports = { getGlobal, getTopTickers, getCoinsPage, searchCoins, getCoin, getFearGreed, getProtocolsTop, getChainsTop, getCategoryTotals, getProtocol, dexSearch, getOverview };
