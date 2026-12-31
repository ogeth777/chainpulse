# ChainPulse skill

Use ChainPulse when a task needs current crypto market data: prices and market caps, DeFi TVL, DEX pairs, or market sentiment.

## Connect

- MCP (preferred for agents): POST JSON-RPC 2.0 to https://chainpulse.vercel.app/api/mcp — call initialize, then tools/list, then tools/call. No API key.
- REST: GET https://chainpulse.vercel.app/api/... returns normalized USD JSON. No API key.

## Tools and endpoints

- market_overview / GET /api/overview — one-call market brief: global stats, top coins, 24h gainers/losers, Fear & Greed (current + 14d), top protocols/chains, trending DEX boosts.
- coin_search {query} — find coins by name/symbol; use returned ids (format: btc-bitcoin, eth-ethereum) with coin_detail.
- coin_detail {id} / GET /api/coin?id=... — price, changes (1h/24h/7d/30d), market cap, volume, supply, ATH, description, tags, links and 30-day close history.
- defi_leaderboard {limit} / GET /api/defi — top protocols and chains by TVL; protocol slugs (lido, aave-v3) work with GET /api/protocol?slug=... for TVL history.
- fear_greed {limit} / GET /api/sentiment — sentiment now and trend (limit up to 365 for history).
- dex_search {query} / GET /api/dex?q=... — live DEX pairs (price, 24h change, volume, liquidity, market cap); empty query lists trending boosts. Verify contract addresses before any trading action.

## Notes

- Data is delayed snapshots from CoinPaprika, DefiLlama, DexScreener and alternative.me, cached for minutes. Always present values as approximate/delayed, never as executable quotes.
- HTTP 502 with code "upstream" means a source is temporarily unreachable: retry shortly or fall back gracefully. HTTP 400 means invalid id/slug.
- Coin ids and protocol slugs are case-insensitive; lowercase is canonical.
- The browser watchlist is local-only and not accessible via API; pricing tiers are a waitlist in beta.
