# Canonical `punkpeye/awesome-remote-mcp-servers` PR — ready to paste

The GitHub token in this environment cannot star/fork external repositories
(`403 Resource not accessible by integration`), so this PR must be opened from your own
GitHub account. Everything the list requires is already live:

- Endpoint answers `initialize`: `https://api.chainpulseee.lol/api/mcp` (streamable HTTP, no auth)
- Glama connector exists and is Healthy: `https://glama.ai/mcp/connectors/io.github.ogeth777/chainpulse`
- **Website backlink to the Glama connector** (mandatory): `https://chainpulseee.lol/agents.html`
  (section "Discovery files" → "Glama connector"), also in README badges
- Official MCP Registry: `io.github.ogeth777/chainpulse` v1.0.0 (active)

## Steps

1. Star https://github.com/punkpeye/awesome-remote-mcp-servers (**required** for PRs to be merged).
2. Fork it, create a branch, and edit `README.md` in section `### 💰 <a name="finance"></a>Finance`
   (between **Cashboard Signals** and **CeylonCharts**, alphabetical order).
3. Insert exactly these three lines:

```markdown
- [ChainPulse](https://chainpulseee.lol/) `https://api.chainpulseee.lol/api/mcp`
  [![ChainPulse MCP connector](https://glama.ai/mcp/connectors/io.github.ogeth777/chainpulse/badges/score.svg)](https://glama.ai/mcp/connectors/io.github.ogeth777/chainpulse)
  🔓 - Free read-only crypto market data: prices, DeFi TVL, DEX pairs and Fear & Greed. No API key.
```

Description is 92 characters (limit 120), ends with a period, auth marker `🔓` = no authentication.

## PR description

```markdown
Adds [ChainPulse](https://chainpulseee.lol/), a free read-only remote MCP server for live
crypto market data (six tools: market_overview, coin_search, coin_detail, defi_leaderboard,
fear_greed, dex_search). No API key or sign-in.

- Endpoint: `https://api.chainpulseee.lol/api/mcp` (Streamable HTTP, answers `initialize`)
- Official MCP Registry: `io.github.ogeth777/chainpulse` v1.0.0 (active)
- Glama connector: https://glama.ai/mcp/connectors/io.github.ogeth777/chainpulse
- Website backlink to the Glama connector: https://chainpulseee.lol/agents.html
- Agent docs: https://chainpulseee.lol/AGENTS.md · https://chainpulseee.lol/llms.txt
- Repository: https://github.com/ogeth777/chainpulse
```

CI will verify the endpoint handshake, auth marker and Glama badge. No other files need changing.
