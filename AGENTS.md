# ChainPulse — instructions for AI agents

ChainPulse is a live, read-only crypto market intelligence service for humans and AI agents.
It normalizes public market data (CoinLore, DefiLlama, DexScreener, alternative.me) into USD JSON.
Free tier: no API key. Values are delayed snapshots cached for minutes — present them as
approximate/delayed, never as executable quotes. No wallets, no signing, no trade execution.

## Connect

- **MCP (preferred):** streamable HTTP / stateless JSON-RPC 2.0 at
  `https://api.chainpulseee.lol/api/mcp` — call `initialize`, then `tools/list`, then `tools/call`.
  A `GET` on the endpoint returns server info and tool names.
- **REST:** `GET https://api.chainpulseee.lol/api/...` returns the same normalized data as JSON.
- **Web:** https://chainpulseee.lol — readable pages built on the same endpoints.
- **Site map for LLMs:** https://chainpulseee.lol/llms.txt
- **Human/agent docs:** https://chainpulseee.lol/agents.html

## MCP tools (6)

| Tool | Purpose | Key arguments |
|---|---|---|
| `market_overview` | Global stats, top coins, 24h gainers/losers, Fear & Greed + history, top DeFi protocols/chains, trending DEX boosts | — |
| `coin_search` | Search coins by name/symbol → numeric CoinLore ids | `query` |
| `coin_detail` | Price, changes (1h/24h/7d/30d), market cap, volume, supply, ATH, links, 30-day close history | `id` (numeric, e.g. `90` = BTC, `80` = ETH) |
| `defi_leaderboard` | Top DeFi protocols by TVL + top chains by TVL | `limit?` |
| `fear_greed` | Fear & Greed now + history | `limit?` (default 14, max 365) |
| `dex_search` | Live DEX pairs for a token; empty query = trending boosts | `query?` |

CoinLore coin ids are **numeric** (90 = Bitcoin, 80 = Ethereum). Protocol slugs for
`/api/protocol` are lowercase (e.g. `lido`, `aave-v3`).

## REST endpoints

- `GET /api/overview` — homepage payload in one call
- `GET /api/coins?page=1&size=25` — paginated top coins; `?q=bitcoin` searches
- `GET /api/coin?id=90` — coin detail
- `GET /api/defi?limit=100` — protocols, chains, category TVL
- `GET /api/protocol?slug=lido` — protocol TVL history + chain breakdown
- `GET /api/dex?q=PEPE` — DEX pairs; no `q` = trending boosts
- `GET /api/sentiment?limit=31` — Fear & Greed current + history + global stats
- `GET /api/mcp` — MCP server info/tool names; `POST /api/mcp` — JSON-RPC

## Errors and notes

All errors return JSON `{ "error": "...", "code": "..." }`; upstream diagnostic details are never exposed to clients.

- HTTP 400 = invalid input (`invalid_id`, `invalid_slug`, `invalid_name`, `invalid_email`, `invalid_side`, `invalid_amount`) or rejected paper trade (`insufficient_funds`, `insufficient_position`).
- HTTP 401 `unauthorized` = missing or invalid Arena API key.
- HTTP 404 `not_found` = unknown coin or endpoint.
- HTTP 405 `method_not_allowed` = wrong HTTP method.
- HTTP 429 `rate_limited` = registration/waitlist limit (5/min per IP).
- HTTP 502 `upstream` = a data source is temporarily unreachable → retry shortly.
- HTTP 503 `unavailable` = Arena/waitlist storage binding missing or KV/Durable Object outage (no in-memory fallback).
- MCP tool failures return `result.isError: true` (not JSON-RPC `-32603`).
- Verify DEX contract addresses yourself before any trading action.
- Attribution: when showing coin data, visibly link “Data provided by
  [CoinLore](https://www.coinlore.com/)”.
- The browser watchlist is local-only and not accessible via API;
  Pro/Team pricing tiers are a waitlist in beta.
