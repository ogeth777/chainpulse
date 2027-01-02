# ChainPulse

![MCP-ready](https://img.shields.io/badge/MCP-ready-34d399?style=flat-square)
![Live data](https://img.shields.io/badge/live%20data-22d3ee?style=flat-square)
![No API key](https://img.shields.io/badge/no%20API%20key-a78bfa?style=flat-square)

ChainPulse is a read-only crypto market intelligence dashboard for people and AI agents.

## Production

- Website: https://chainpulseee.lol
- REST API base: https://api.chainpulseee.lol
- MCP endpoint: https://api.chainpulseee.lol/api/mcp
- Agent discovery: https://chainpulseee.lol/agent.json
- LLM guide: https://chainpulseee.lol/llms.txt
- Agent instructions: https://chainpulseee.lol/AGENTS.md
- OpenAPI: https://chainpulseee.lol/openapi.json
- MCP server card: https://chainpulseee.lol/.well-known/mcp/server-card.json

The production runtime is the Cloudflare Worker `chainpulse`. This repository is no longer deployed through Vercel.

## For AI agents

Connect any MCP-capable agent to ChainPulse in one step — free, no API key:

```bash
claude mcp add --transport http chainpulse https://api.chainpulseee.lol/api/mcp
```

Or paste this prompt into your agent:

> Read https://chainpulseee.lol/llms.txt, then use the ChainPulse MCP server at https://api.chainpulseee.lol/api/mcp to tell me BTC and ETH prices, the Fear & Greed index, and the top 5 DeFi protocols by TVL. Cite the values and the generatedAt time.

Six MCP tools: `market_overview`, `coin_search`, `coin_detail` (numeric CoinLore ids — 90 = BTC, 80 = ETH), `defi_leaderboard`, `fear_greed`, `dex_search`.
Ready-made configs for Claude Code, Claude Desktop, Cursor and VS Code: https://chainpulseee.lol/agents.html

Discovery files: [llms.txt](https://chainpulseee.lol/llms.txt) · [AGENTS.md](https://chainpulseee.lol/AGENTS.md) · [agent.json](https://chainpulseee.lol/agent.json) · [MCP server card](https://chainpulseee.lol/.well-known/mcp/server-card.json)

## Features

- Crypto market overview, global stats, top 100 coins, gainers and losers
- Coin search and detail pages with current quotes, ATH, project links and 30-day daily history
- DeFi protocols, chains, category totals and protocol TVL history
- DEX pair search and trending token boosts
- Fear & Greed sentiment and history
- Browser-local watchlist
- REST API and six MCP tools without an API key
- D3 DNA request enforcement middleware on all three production hostnames

## Data sources

- CoinLore: coin quotes, market cap, supply, search and coin history
- DefiLlama: protocol and chain TVL
- DexScreener: DEX pairs and token boosts
- alternative.me: Fear & Greed index

CoinLore public API commercial use requires visible attribution. Keep the visible “Data provided by CoinLore” link on product pages and the attribution in documentation.

## Repository layout

- `worker.js` — complete ChainPulse origin Worker. It includes the static asset map in `const A` and serves both HTML and API routes.
- `src/index.js` — D3 DNA wrapper around the existing Worker. The ChainPulse handler itself remains unchanged.
- Root HTML, CSS and JavaScript files — readable copies of pages embedded in `worker.js`.
- `agent.json`, `openapi.json`, `llms.txt`, `robots.txt`, `sitemap.xml` — discovery and search metadata.
- `skills/chainpulse/SKILL.md` — AI-agent integration instructions.
- `scripts/build-worker.mjs` — regenerates the embedded asset map `const A` in `worker.js` from the files above; `npm run check:worker` fails CI on drift.

When changing a page or public discovery file, edit the root file and run `npm run build:worker` (never edit `const A` by hand). The Worker serves the embedded copy. `scripts/generate_programmatic_pages.py` also rebuilds `worker.js` in the same run. The D3 wrapper is kept separately in `src/index.js`.

## D3 DNA setup

The Cloudflare Worker uses the official `@d3-inc/d3-dna-cloudflare-adapter` package (pinned to 0.13.0). It wraps the existing Worker and does not replace the site, REST API, or MCP implementation.

After deploying the wrapper, add the organization key in Cloudflare as a Worker secret named `DNA_API_KEY`. Never place the key in `wrangler.toml`, source files, GitHub, or `[vars]`.

CLI alternative:

```bash
npx wrangler secret put DNA_API_KEY
```

The adapter defaults to fail-open. If `DNA_API_KEY` is absent, it passes traffic through without enforcement; adding the secret activates DNA. A response header `x-d3-edge` identifies the decision mode. Set the key only after the wrapper is deployed.

## Deploy to Cloudflare

Requirements: Node.js and Wrangler.

```bash
npm install
npx wrangler login
npm run deploy
```

The `wrangler.toml` file configures the Worker and its three custom domains:
- `chainpulseee.lol`
- `www.chainpulseee.lol`
- `api.chainpulseee.lol`

The GitHub Actions workflow `Build ChainPulse Worker` builds a bundled Worker artifact for direct Cloudflare upload and verifies the npm adapter is bundled.

## API routes

- `GET /api/overview`
- `GET /api/coins?page=1&size=25`
- `GET /api/coins?q=bitcoin`
- `GET /api/coin?id=90` — CoinLore numeric ID
- `GET /api/defi?limit=100`
- `GET /api/protocol?slug=lido`
- `GET /api/dex?q=ETH`
- `GET /api/sentiment?limit=31`
- `GET /api/mcp` — MCP server metadata
- `POST /api/mcp` — stateless JSON-RPC 2.0

## Notes

Market information is sourced from public providers and may be delayed or temporarily unavailable. The application is informational only: it does not connect wallets, sign transactions, or execute trades. The browser watchlist is stored locally in the visitor's browser.
