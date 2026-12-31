# ChainPulse

ChainPulse is a live, read-only crypto market intelligence dashboard for people and AI agents. It combines market, DeFi, DEX, protocol, and sentiment data in a static web interface backed by serverless API routes.

## Features

- Live market overview and top-coin table
- Individual coin pages and watchlist
- DeFi TVL and protocol data
- DEX volume and rankings
- Crypto Fear & Greed sentiment
- Agent-facing documentation, skill file, and MCP-style endpoint
- Read-only operation; no wallet connection and no transaction signing

## Project structure

- `index.html`, `app.js`, `style.css` — dashboard
- `coin.html`, `coins.html`, `defi.html`, `dex.html`, `sentiment.html`, `watchlist.html` — feature pages
- `api/` — Vercel serverless data routes and upstream adapters
- `agents.html`, `llms.txt`, `skills/chainpulse/SKILL.md` — agent integration material

## Run locally

Serve the directory with any static web server:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

The static pages will load, but the Vercel API routes require a compatible serverless runtime. For complete behavior, deploy the project to Vercel.

## Deploy to Vercel

This project has no dependency installation or build step. Configure Vercel with:

- Install command: `true`
- Build command: `true`
- Output directory: `.`

The JavaScript files inside `api/` are serverless functions.

## Data and risk notice

ChainPulse uses public third-party APIs. Responses can be delayed, incomplete, rate-limited, or unavailable. The service is informational only and does not provide financial advice, execute trades, connect wallets, or request private keys or seed phrases.
