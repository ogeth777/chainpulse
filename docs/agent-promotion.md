# ChainPulse — agent promotion texts (drafts, not published)

Status: **Official MCP Registry active (v1.0.0), Glama connector live and healthy, one-click install links and Agent Plugin 1.0.0 in place.**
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
2. **Glama connector — LIVE.** `https://glama.ai/mcp/connectors/io.github.ogeth777/chainpulse`
   (imported from the official registry; Healthy, 100% uptime/24h, TDQS C 2.9/5.0).
   `glama.json` declares `"maintainers": ["ogeth777"]`. To improve the score and manage health
   checks/analytics, claim ownership on that page as `ogeth777`. `/agents.html` and README carry
   a visible backlink to the connector (required by `punkpeye/awesome-remote-mcp-servers`).
3. **awesome-remote-mcp-servers PR — opened ([#192](https://github.com/NHTanvir/awesome-remote-mcp-servers/pull/192) in a smaller fork; canonical PR tracked in the final report).**
   Canonical repo `punkpeye/awesome-remote-mcp-servers` requires: star the repo first,
   Glama connector badge, a **website** backlink to the Glama connector (here
   `https://chainpulseee.lol/agents.html`), auth marker `🔓`, one sentence ≤120 chars,
   alphabetical within the category, and a passing `initialize` handshake.
4. **GitHub onboarding (already done in the repo).** Description, homepage
   (https://chainpulseee.lol), and topics are set; `server.json`, `glama.json`, `plugin.json`,
   `mcp.json` and `skills/chainpulse/SKILL.md` sit in the root; README has registry/Glama badges,
   one-click links and all six tools. GitHub's curated registry (`api.mcp.github.com`) does not
   list ChainPulse yet — it picks entries from the official registry editorially.

## 5. Additional honest channels (free, no fake traffic)

Implemented in the repo/site already:

- **One-click install links** (Cursor deeplink, VS Code `vscode:mcp/install` via `vscode.dev/redirect`) on `/agents.html` and in README; Claude Code and Claude Desktop instructions alongside.
- **Agent Plugins 1.0.0** (`plugin.json`, `mcp.json`, `skills/chainpulse/SKILL.md` with Agent Skills frontmatter) — discoverable by ChatGPT, Codex CLI, Cursor, GitHub Copilot, VS Code and Kiro.
- **Discovery metadata** — `/llms.txt`, `/AGENTS.md`, `/server.json`, `/glama.json`, `/agent.json`, `/openapi.json`, `/.well-known/mcp/server-card.json`, `/sitemap.xml`, `robots.txt` explicit allow rules for AI crawlers; 6 MCP tools now expose titles, detailed descriptions and read-only annotations in `tools/list`, plus server `instructions` on `initialize`.

Manual/free follow-ups for the owner (each needs an account or review, so no automated sign-ups):

| Channel | Cost | How | Notes |
|---|---|---|---|
| `punkpeye/awesome-remote-mcp-servers` | Free | GitHub PR | Requirements in step 3; CI verifies handshake + badge |
| `TensorBlock/awesome-mcp-servers` | Free | PR / "Add MCP server" issue | Provides a hosted registry API and profiles |
| Docker MCP Catalog (`docker/mcp-registry`) | Free | PR | Remote servers accepted; Docker reviews |
| ToolHive Catalog | Free | PR with `server.json` | Stacklok curated catalog |
| Cline MCP Marketplace | Free | GitHub issue | Repo URL + 400×400 PNG logo + short reason |
| `mcp.directory` | Free | Web form or auto-import | Imports from official registry; install configs per client |
| `cursor.directory` | Free | GitHub sign-in | Community Cursor marketplace |
| `mcpservers.org` | Free queue | Web form | ~2 weeks free; paid fast-track not needed |
| Claude Connectors Directory | Free to submit | Developer portal (paid Claude plan) | Needs privacy policy, 512px icon, tool titles + read-only annotations (now present) |
| Context7 | Free | Add docs | Helps coding agents fetch current setup instructions |

**Skip deliberately:** Smithery and PulseMCP closed direct submissions; mcp.so is paid; no paid
placements, no fake traffic, no automated sign-ups, no A2A card without a real A2A JSON-RPC endpoint.

`docs/mcp-catalog-submissions.md` is superseded by this file — it is kept only as a short pointer
so outdated submission fields do not circulate.
