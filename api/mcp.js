const up = require('./_upstreams');
const TOOLS = [
  { name: 'market_overview', description: 'Full market overview: global stats, top coins, 24h gainers/losers, Fear & Greed current + 14d history, top DeFi protocols and chains, trending DEX boosts.', inputSchema: { type: 'object', properties: {} } },
  { name: 'coin_search', description: 'Search cryptocurrencies by name or symbol. Returns CoinPaprika ids usable with coin_detail.', inputSchema: { type: 'object', properties: { query: { type: 'string', description: 'Name or symbol, e.g. bitcoin or ETH' } }, required: ['query'] } },
  { name: 'coin_detail', description: 'Detail for one coin: price, 1h/24h/7d/30d changes, market cap, volume, supply, ATH, description, tags, links and 30-day close history.', inputSchema: { type: 'object', properties: { id: { type: 'string', description: 'CoinPaprika coin id, e.g. btc-bitcoin' } }, required: ['id'] } },
  { name: 'defi_leaderboard', description: 'Top DeFi protocols by TVL plus top chains by TVL.', inputSchema: { type: 'object', properties: { limit: { type: 'number', description: 'How many protocols (default 20, max 200)' } } } },
  { name: 'fear_greed', description: 'Fear & Greed index: current value/label and history.', inputSchema: { type: 'object', properties: { limit: { type: 'number', description: 'History points (default 14, max 365)' } } } },
  { name: 'dex_search', description: 'Search live DEX pairs for a token (price, 24h change, volume, liquidity, market cap). Empty query returns trending boosts.', inputSchema: { type: 'object', properties: { query: { type: 'string', description: 'Token symbol, name or contract address (optional)' } } } }
];
function ok(id, result) { return { jsonrpc: '2.0', id: id == null ? null : id, result }; }
function errBody(id, code, message) { return { jsonrpc: '2.0', id: id == null ? null : id, error: { code, message } }; }
function textResult(data) { return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }], isError: false }; }
function errorResult(msg) { return { content: [{ type: 'text', text: String(msg) }], isError: true }; }
async function callTool(name, args) {
  if (name === 'market_overview') return up.getOverview();
  if (name === 'coin_search') { const q = String((args && (args.query || args.q)) || ''); return { query: q, results: await up.searchCoins(q) }; }
  if (name === 'coin_detail') return up.getCoin(String((args && (args.id || args.coinId)) || ''));
  if (name === 'defi_leaderboard') { const limit = (args && args.limit) || 20; const settled = await Promise.allSettled([up.getProtocolsTop(limit), up.getChainsTop(10)]); return { protocols: settled[0].status === 'fulfilled' ? settled[0].value : [], chains: settled[1].status === 'fulfilled' ? settled[1].value : [] }; }
  if (name === 'fear_greed') return up.getFearGreed((args && args.limit) || 14);
  if (name === 'dex_search') return up.dexSearch(String((args && args.query) || ''));
  throw new Error('Unknown tool: ' + name);
}
module.exports = async (req, res) => {
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', 'no-store');
  if (req.method === 'GET') {
    return res.status(200).json({ name: 'chainpulse', version: '1.0.0', transport: 'http (stateless JSON-RPC over POST)', endpoint: '/api/mcp', tools: TOOLS.map((t) => t.name) });
  }
  if (req.method !== 'POST') {
    res.setHeader('allow', 'GET, POST');
    return res.status(405).json(errBody(null, -32600, 'Method not allowed: use POST for JSON-RPC'));
  }
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { return res.status(200).json(errBody(null, -32700, 'Parse error')); } }
  if (!body || typeof body !== 'object') return res.status(200).json(errBody(null, -32600, 'Invalid Request'));
  const id = ('id' in body) ? body.id : null;
  const method = body.method;
  const params = body.params || {};
  try {
    if (method === 'initialize') {
      const supported = ['2025-11-25', '2025-08-18', '2025-06-18', '2025-03-26', '2024-11-05'];
      const requested = params && params.protocolVersion;
      const protocolVersion = supported.includes(requested) ? requested : '2025-11-25';
      return res.status(200).json(ok(id, { protocolVersion, capabilities: { tools: { listChanged: false } }, serverInfo: { name: 'chainpulse', version: '1.0.0' }, instructions: 'Live crypto market data: coins, DeFi TVL, DEX pairs and Fear & Greed. No API key required. Call tools/list for schemas.' }));
    }
    if (method === 'notifications/initialized' || method === 'notifications/cancelled') { res.status(202).end(); return; }
    if (method === 'ping') return res.status(200).json(ok(id, {}));
    if (method === 'tools/list') return res.status(200).json(ok(id, { tools: TOOLS }));
    if (method === 'tools/call') {
      const name = params && params.name;
      const args = (params && params.arguments) || {};
      if (!TOOLS.some((t) => t.name === name)) return res.status(200).json(errBody(id, -32602, 'Unknown tool: ' + name));
      try {
        const data = await callTool(name, args);
        return res.status(200).json(ok(id, textResult(data)));
      } catch (e) {
        return res.status(200).json(ok(id, errorResult(e && e.message ? e.message : 'Tool error')));
      }
    }
    return res.status(200).json(errBody(id, -32601, 'Method not found: ' + method));
  } catch (e) {
    return res.status(200).json(errBody(id, -32603, 'Internal error'));
  }
};
