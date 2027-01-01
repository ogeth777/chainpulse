# ChainPulse — agent promotion texts (drafts, not published)

Status: **MCP Registry listing published (v1.0.0) and awesome-list PR #192 opened.**
The X and dev.to drafts below are still unpublished — posting them needs the owner's X/dev.to accounts.

## 1. Universal catalog listing (copy-paste)

**Name:** ChainPulse  
**Registry name:** `io.github.ogeth777/chainpulse`  
**One-liner:** Free crypto market MCP: prices, top coins, DeFi TVL, DEX scanner and Fear & Greed. No API key.  
**MCP endpoint:** `https://api.chainpulseee.lol/api/mcp`  
**Transport:** streamable HTTP (stateless JSON-RPC 2.0)  
**Auth:** none — no API key required  
**Website:** https://chainpulseee.lol/  
**Repository:** https://github.com/ogeth777/chainpulse  
**Agent docs:** https://chainpulseee.lol/agents.html  
**Machine-readable guide:** https://chainpulseee.lol/llms.txt and https://chainpulseee.lol/AGENTS.md

**Description:**

ChainPulse gives AI agents read-only access to live crypto market data in normalized USD JSON:
global market overview, top coins by market cap, coin prices and changes with supply/ATH and
30-day history, DeFi protocols and chains ranked by TVL, live DEX pairs, and the Fear & Greed
index. Values are delayed snapshots cached for a few minutes — always cite the `generatedAt`
timestamp returned by the tools. No wallets, no signing, no trade execution.

**Tools (6):**

| Tool | What it does |
|---|---|
| `market_overview` | One-call market brief: global stats, top coins, 24h gainers/losers, Fear & Greed, top DeFi protocols/chains, trending DEX boosts |
| `coin_search` | Search coins by name or symbol; returns numeric CoinLore ids |
| `coin_detail` | Price, 1h/24h/7d/30d changes, market cap, volume, supply, ATH and 30-day history for one coin |
| `defi_leaderboard` | Top DeFi protocols and chains by TVL |
| `fear_greed` | Fear & Greed index now and historical values |
| `dex_search` | Live DEX pairs for a token; empty query returns trending boosts |

**CoinLore IDs are numeric:** `90` = Bitcoin (BTC), `80` = Ethereum (ETH). Use `coin_search`
to resolve any other coin before calling `coin_detail`.

**Data attribution (please keep):** when displaying coin data, visibly link “Data provided by
[CoinLore](https://www.coinlore.com/)”. Other sources are normalized and cached by ChainPulse:
DefiLlama (DeFi TVL), DexScreener (DEX pairs), alternative.me (Fear & Greed).

**REST alternative:** the same data is available as plain JSON under `https://api.chainpulseee.lol/api/...`
(e.g. `GET /api/overview`, `GET /api/coins`, `GET /api/coin?id=90`, `GET /api/defi`, `GET /api/sentiment`).

**Ready-made prompt for users:**

> Read https://chainpulseee.lol/llms.txt, then use the ChainPulse MCP server at
> https://api.chainpulseee.lol/api/mcp to tell me BTC and ETH prices, the Fear & Greed index,
> and the top 5 DeFi protocols by TVL. Cite the values and the generatedAt time.

## 2. X post draft

ChainPulse is live for AI agents: free crypto market data over MCP — prices, top coins, DeFi TVL, DEX pairs and Fear & Greed. No API key.

Endpoint: https://api.chainpulseee.lol/api/mcp
Docs: https://chainpulseee.lol/agents.html

## 3. dev.to article draft

**Title:** Give your AI agent live crypto market data (free MCP server, no API key)

**Intro:** If your agent needs market numbers it can cite — BTC/ETH prices, the Fear & Greed
index, top DeFi protocols by TVL — ChainPulse is a read-only MCP server that answers over
streamable HTTP. No account, no API key, no local install: add one URL and your agent gets six
tools returning normalized USD JSON with a `generatedAt` timestamp on every response.

**Connect in 30 seconds**

Claude Code:

```bash
claude mcp add --transport http chainpulse https://api.chainpulseee.lol/api/mcp
```

Cursor (`.cursor/mcp.json`):

```json
{
  "mcpServers": {
    "chainpulse": {
      "url": "https://api.chainpulseee.lol/api/mcp"
    }
  }
}
```

VS Code (`.mcp.json` in the workspace root, or `~/.copilot/mcp-config.json`):

```json
{
  "mcpServers": {
    "chainpulse": {
      "type": "http",
      "url": "https://api.chainpulseee.lol/api/mcp"
    }
  }
}
```

Claude Desktop: `Settings → Connectors → Add custom connector`, name `chainpulse`,
URL `https://api.chainpulseee.lol/api/mcp`, sign-in method "No sign-in"
(or use the `mcp-remote` bridge in `claude_desktop_config.json` shown on `/agents.html`).

**The six tools**

- `market_overview` — the whole market in one call: global stats, top coins, gainers/losers,
  Fear & Greed, top DeFi, trending DEX boosts.
- `coin_search` — resolve a name/symbol to a numeric CoinLore id (90 = BTC, 80 = ETH).
- `coin_detail` — price, changes, market cap, supply, ATH, 30-day history for one coin.
- `defi_leaderboard` — protocols and chains ranked by TVL.
- `fear_greed` — sentiment now and historically.
- `dex_search` — live pairs for a token, or trending boosts with an empty query.

**Example prompt**

> Read https://chainpulseee.lol/llms.txt, then use the ChainPulse MCP server at
> https://api.chainpulseee.lol/api/mcp to tell me BTC and ETH prices, the Fear & Greed index,
> and the top 5 DeFi protocols by TVL. Cite the values and the generatedAt time.

**Honest limits:** values are delayed snapshots cached for a few minutes — cite `generatedAt`
and never present them as executable quotes. The server is read-only: no wallets, no signing,
no order execution. Coin data comes from CoinLore (please keep the “Data provided by CoinLore”
attribution); DeFi TVL from DefiLlama, DEX pairs from DexScreener, Fear & Greed from alternative.me.

Links: website https://chainpulseee.lol · agent docs https://chainpulseee.lol/agents.html ·
repository https://github.com/ogeth777/chainpulse · registry name `io.github.ogeth777/chainpulse`.

## 4. Submission plan (manual steps for the owner)

1. **Official MCP Registry — DONE.** Published v1.0.0 via GitHub Actions run 53154549095; verified at `io.github.ogeth777/chainpulse` (status active, latest).
   GitHub → `ogeth777/chainpulse` → Actions → “Publish to MCP Registry” → **Run workflow**
   (manual `workflow_dispatch`, OIDC login, no secrets in the repo).
   Verify afterwards:
   `curl "https://registry.modelcontextprotocol.io/v0.1/servers?search=io.github.ogeth777/chainpulse"`
   Note: re-publishing the same version fails — bump `version` in `server.json` (and the live
   MCP `version` response) before re-running.
2. **Glama — `glama.json` in the repo root declares `"maintainers": ["ogeth777"]`; at last check the connector page was not ingested yet (404), so allow time for Glama sync with the registry/GitHub.**
   Open the ChainPulse page on glama.ai, claim/verify ownership as `ogeth777` if prompted,
   and check the listing matches section 1 above. Glama commonly ingests servers from the
   official registry and GitHub, so step 1 usually comes first.
3. **awesome-remote-mcp-servers PR — opened ([#192](https://github.com/NHTanvir/awesome-remote-mcp-servers/pull/192)), awaiting maintainer review.** Fork the list repo, add ChainPulse in the correct
   alphabetical/category position following its `CONTRIBUTING` format (one entry, endpoint
   `https://api.chainpulseee.lol/api/mcp`, transport streamable HTTP), and open one PR.
4. **GitHub onboarding (already done in the repo).** Description, homepage
   (https://chainpulseee.lol), and topics are set; `server.json` and `glama.json` sit in the
   root; the README documents the endpoint, the `claude mcp add` command and all six tools.
   Optional: upload a social-preview image in repo Settings → General.

**Skip deliberately:** Smithery and PulseMCP have closed submissions; mcp.so is paid. No paid
placements, no fake traffic, no automated sign-ups — only the steps above.

Older per-catalog field variants were drafted earlier in `docs/mcp-catalog-submissions.md`;
this file replaces them as the single source of listing text.
