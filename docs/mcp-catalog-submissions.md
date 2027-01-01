# ChainPulse — MCP catalog submission texts

Prepared copy-paste texts for MCP directories. **Not submitted anywhere yet** —
review, fill the bracketed placeholders, then submit manually.

Shared facts (use verbatim where a form asks):

- **Name:** ChainPulse
- **Website:** https://chainpulseee.lol
- **Remote MCP endpoint:** https://api.chainpulseee.lol/api/mcp
- **Transport:** streamable HTTP (stateless JSON-RPC 2.0 over POST; GET returns server info + tool names)
- **Authentication:** none (free tier, no API key)
- **Repository:** https://github.com/ogeth777/chainpulse
- **Author/provider:** ChainPulse
- **License/source:** public production service; data from CoinLore, DefiLlama, DexScreener, alternative.me
- **Categories:** Finance, Cryptocurrency, Market Data
- **Tags:** crypto, cryptocurrency, defi, tvl, dex, market-data, fear-greed, bitcoin, ethereum, llm, ai-agents

Short description (240 chars):

> Live crypto market data for AI agents: coin prices & market caps, DeFi TVL leaderboard, live DEX pairs and Fear & Greed. Free remote MCP server, no API key.

Tools (all listings):

| Tool | Description |
|---|---|
| `market_overview` | Global stats, top coins, 24h gainers/losers, Fear & Greed + 14d history, top DeFi protocols/chains, trending DEX boosts |
| `coin_search` | Search coins by name/symbol → numeric CoinLore ids (90 = BTC, 80 = ETH) |
| `coin_detail` | Price, 1h/24h/7d/30d changes, market cap, volume, supply, ATH, links, 30-day history |
| `defi_leaderboard` | Top DeFi protocols by TVL + top chains by TVL |
| `fear_greed` | Fear & Greed index now + history |
| `dex_search` | Live DEX pairs for a token; empty query = trending boosts |

---

## 1. Smithery (smithery.ai)

- **Server name:** chainpulse
- **Display name:** ChainPulse — Live Crypto Market Intelligence
- **Endpoint type:** Remote / hosted (streamable HTTP) — no local package to install
- **Endpoint URL:** https://api.chainpulseee.lol/api/mcp
- **Homepage:** https://chainpulseee.lol
- **Description:**

> ChainPulse gives AI agents live, read-only crypto market data through a remote MCP server — no API key required. Ask for the full market overview (global stats, top coins, 24h gainers/losers), look up any coin by name/symbol and get price, changes, market cap, supply, ATH and 30-day history, rank DeFi protocols and chains by TVL, read the Fear & Greed index, or search live DEX pairs and trending tokens. Data is normalized USD from CoinLore, DefiLlama, DexScreener and alternative.me, briefly cached. Informational only: no wallets, no signing, no trade execution.

- **Tools:** market_overview, coin_search, coin_detail, defi_leaderboard, fear_greed, dex_search
- **Example prompt for the listing:**

> Read https://chainpulseee.lol/llms.txt, then use the ChainPulse MCP server at https://api.chainpulseee.lol/api/mcp to tell me today's BTC and ETH prices, Fear & Greed index, and top 5 DeFi protocols by TVL.

---

## 2. Glama (glama.ai/mcp/servers)

Glama indexes public GitHub repositories automatically. Nothing to submit by hand
besides making the repo discoverable:

- **Repo description (GitHub "About"):** Live crypto market intelligence for humans and AI agents — remote MCP server + REST API for prices, DeFi TVL, DEX pairs and Fear & Greed. Free, no API key.
- **Topics:** `mcp`, `mcp-server`, `model-context-protocol`, `crypto`, `cryptocurrency`, `defi`, `tvl`, `dex`, `market-data`, `bitcoin`, `ethereum`, `ai-agents`, `llms`
- **README** already contains: MCP-ready badge, live endpoint, `claude mcp add` command, tool list, llms.txt / AGENTS.md / A2A card links.
- After the repo is pushed with these files, claim/verify the server page on Glama
  and add the Glama score badge snippet it generates to the README.

---

## 3. mcp.so

- **Server name:** ChainPulse
- **URL:** https://api.chainpulseee.lol/api/mcp
- **Type:** Remote (streamable HTTP)
- **Category:** Finance / Crypto
- **Description:**

> ChainPulse is a free remote MCP server for live crypto market intelligence. Six read-only tools: market_overview (global stats, top coins, gainers/losers, Fear & Greed, top protocols/chains, trending DEX), coin_search (name/symbol → numeric CoinLore id), coin_detail (price, changes, supply, ATH, 30-day history, links), defi_leaderboard (protocols/chains by TVL), fear_greed (index + history) and dex_search (live DEX pairs or trending boosts). No API key, normalized USD from CoinLore, DefiLlama, DexScreener and alternative.me. Website: https://chainpulseee.lol · Agent guide: https://chainpulseee.lol/AGENTS.md

- **Install/config snippet:**

```json
{
  "mcpServers": {
    "chainpulse": {
      "url": "https://api.chainpulseee.lol/api/mcp"
    }
  }
}
```

---

## 4. PulseMCP (pulsemcp.com)

- **Server name:** ChainPulse
- **Website:** https://chainpulseee.lol
- **Server URL:** https://api.chainpulseee.lol/api/mcp
- **Category:** Finance
- **Short description:** Live crypto prices, DeFi TVL, DEX pairs and Fear & Greed for AI agents via a free remote MCP server. No API key.
- **Long description:**

> ChainPulse exposes live crypto market data to AI agents over MCP (streamable HTTP, stateless JSON-RPC) and REST. Tools: market_overview for a one-call market brief; coin_search + coin_detail for any coin (numeric CoinLore ids, 90 = BTC, 80 = ETH) with price, changes, supply, ATH and 30-day history; defi_leaderboard for protocols and chains ranked by TVL; fear_greed for sentiment now and historically; dex_search for live DEX pairs or trending boosts. Responses are normalized USD JSON from CoinLore, DefiLlama, DexScreener and alternative.me, briefly cached. Read-only and informational: no wallets, no signing, no trade execution. Agent docs: https://chainpulseee.lol/agents.html · A2A card: https://chainpulseee.lol/.well-known/agent-card.json

---

## 5. MCP Registry (official)

Registry-ready file is in this repo root: **`server.json`**
(name `lol.chainpulseee/chainpulse`, remote streamable-http endpoint).
Publishing (separate manual step, needs the domain owner's registry auth):

```bash
# after installing mcp-publisher and logging in with GitHub/domain auth:
mcp-publisher publish server.json
```

Notes for the publisher flow:

- Namespace `lol.chainpulseee` is the reversed-domain form of `chainpulseee.lol`;
  domain control must be proven for that namespace at publish time.
- Icon: optional — upload a 512×512 PNG logo when publishing if the form asks.
- Keep `server.json` version in sync with the MCP server `version` (`1.0.0`).

---

## Placeholders to fill before submitting

- [ ] Contact email for directory listings: `[add email]`
- [ ] Logo/icon file (512×512 PNG): `[to do]`
- [ ] Smithery namespace/account confirmed: `[to do]`
- [ ] Glama server claimed after repo push: `[to do]`
