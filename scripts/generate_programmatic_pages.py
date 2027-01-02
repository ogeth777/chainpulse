#!/usr/bin/env python3
"""Generate static snapshot pages for top coins and DeFi protocols.

Fetches the live ChainPulse API (same endpoints the site uses), writes
  coin/<slug>.html  — top 20 coins by market cap
  defi/<slug>.html  — top 20 protocols by TVL
and refreshes the matching entries in sitemap.xml, then rebuilds the
embedded asset map A in worker.js in the same run. Run manually before
deploying; pages are snapshots with an explicit generation timestamp and
link back to the live tools. Existing numeric ?id= pages are untouched.

Usage: python3 scripts/generate_programmatic_pages.py
Env:   CHAINPULSE_BASE (default https://chainpulseee.lol)
"""
import html
import json
import os
import re
import subprocess
import sys
import time
import unicodedata
import urllib.request
import urllib.error
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BASE = os.environ.get("CHAINPULSE_BASE", "https://chainpulseee.lol").rstrip("/")
SITE = "https://chainpulseee.lol"
UA = {"User-Agent": "ChainPulse generator/1.0", "Accept": "application/json"}


def fetch_json(path):
    url = BASE + path
    last = None
    for attempt in range(3):
        try:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=30) as r:
                return json.load(r)
        except Exception as e:  # keep generation robust against transient API hiccups
            last = e
            time.sleep(2 * (attempt + 1))
    raise RuntimeError(f"failed to fetch {url}: {last}")


def slugify(text):
    s = unicodedata.normalize("NFKD", str(text or ""))
    s = s.encode("ascii", "ignore").decode("ascii").lower()
    s = re.sub(r"[^a-z0-9]+", "-", s).strip("-")
    return s or "item"


def fmt_usd(v):
    if v is None or not isinstance(v, (int, float)):
        return "—"
    a = abs(v)
    if a >= 1e12:
        return f"${v / 1e12:,.2f}T"
    if a >= 1e9:
        return f"${v / 1e9:,.2f}B"
    if a >= 1e6:
        return f"${v / 1e6:,.2f}M"
    if a >= 1e3:
        return f"${v / 1e3:,.2f}K"
    return f"${v:,.2f}"


def fmt_pct(v):
    if v is None or not isinstance(v, (int, float)):
        return "—"
    sign = "+" if v > 0 else ""
    return f"{sign}{v:.2f}%"


def fmt_num(v):
    if v is None or not isinstance(v, (int, float)):
        return "—"
    return f"{v:,.0f}" if abs(v) >= 1 else f"{v:g}"


def esc(v):
    return html.escape(str(v if v is not None else ""), quote=True)


def header():
    return """<header class="nav">
  <a class="brand" href="/"><span class="logo" aria-hidden="true"></span>ChainPulse</a>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/agents.html">For Agents</a><a class="pill" href="/api/mcp"><span class="dot"></span>MCP live</a></nav>
</header>"""


def footer():
    return """<footer>
  <div><strong>ChainPulse</strong><span>Live market data, agent-readable.</span></div>
  <nav><a href="/coins.html">Coins</a><a href="/defi.html">DeFi</a><a href="/dex.html">DEX</a><a href="/sentiment.html">Sentiment</a><a href="/watchlist.html">Watchlist</a><a href="/arena.html">Arena</a><a href="/llms.txt">llms.txt</a><a href="/agent.json">agent.json</a></nav>
<p class="hint" style="text-align:center;margin:10px 0">Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a>.</p>
</footer>"""


def head(title, description, canonical, jsonld):
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{esc(title)}</title>
<meta name="description" content="{esc(description)}">
<link rel="canonical" href="{esc(canonical)}">
<meta name="robots" content="index, follow">
<meta property="og:title" content="{esc(title)}">
<meta property="og:description" content="{esc(description)}">
<meta property="og:type" content="website">
<meta property="og:url" content="{esc(canonical)}">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='4' y='4' width='10' height='10' rx='3' fill='%2322d3ee'/%3E%3Crect x='18' y='4' width='10' height='10' rx='3' fill='%23818cf8'/%3E%3Crect x='4' y='18' width='10' height='10' rx='3' fill='%23a78bfa'/%3E%3Crect x='18' y='18' width='10' height='10' rx='3' fill='%23e879f9'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<meta name="theme-color" content="#05060a">
<link rel="stylesheet" href="/style.css">
<script type="application/ld+json">{jsonld}</script>
</head>"""


def kv(label, value):
    return f"<div><span>{esc(label)}</span><strong>{esc(value)}</strong></div>"


def coin_page(c, snapshot_iso, snapshot_human):
    name = c.get("name") or "Coin"
    symbol = (c.get("symbol") or "").upper()
    slug = c["slug"]
    canonical = f"{SITE}/coin/{slug}.html"
    title = f"{name} ({symbol}) price, market cap and stats — ChainPulse"
    desc = (f"{name} ({symbol}) snapshot: price {fmt_usd(c.get('price'))}, "
            f"24h {fmt_pct(c.get('change24h'))}, market cap {fmt_usd(c.get('marketCap'))}. "
            f"Snapshot {snapshot_human}. Live data via ChainPulse web, REST and MCP.")
    jsonld = json.dumps({
        "@context": "https://schema.org",
        "@type": "FinancialProduct",
        "name": f"{name} ({symbol})",
        "alternateName": symbol,
        "description": desc,
        "url": canonical,
        "provider": {"@type": "Organization", "name": "ChainPulse", "url": f"{SITE}/"},
        "dateModified": snapshot_iso,
    }, ensure_ascii=False)
    tags = "".join(f'<span class="pilltag">{esc(t)}</span>' for t in (c.get("tags") or [])[:8])
    desc_text = (c.get("description") or "").strip()
    about = ""
    if desc_text or tags:
        about = f'<p style="color:var(--muted);line-height:1.65">{esc(desc_text[:600])}</p>' if desc_text else ""
        if tags:
            about += f'<p style="margin-top:12px">{tags}</p>'
    links = c.get("links") or {}
    link_row = ""
    for label, key in [("Website", "website"), ("Explorer", "explorer")]:
        if links.get(key):
            link_row += f'<a class="pilltag" href="{esc(links[key])}" target="_blank" rel="noopener">{label}</a>'
    stats = "".join([
        kv("Price", fmt_usd(c.get("price"))),
        kv("24h change", fmt_pct(c.get("change24h"))),
        kv("7d change", fmt_pct(c.get("change7d"))),
        kv("Market cap", fmt_usd(c.get("marketCap"))),
        kv("24h volume", fmt_usd(c.get("volume24h"))),
        kv("Rank", f"#{c.get('rank')}" if c.get("rank") else "—"),
        kv("Circulating supply", fmt_num(c.get("circulatingSupply"))),
        kv("ATH price", fmt_usd(c.get("athPrice"))),
    ])
    return f"""{head(title, desc, canonical, jsonld)}
<body>
{header()}
<main>
  <section class="page-head">
    <p class="eyebrow">Coin snapshot</p>
    <h1>{esc(name)} <span class="grad">({esc(symbol)})</span></h1>
    <p>{esc(name)} ranked #{esc(c.get('rank') or '—')} by market cap at snapshot time. This page is a static snapshot generated {esc(snapshot_human)} from the ChainPulse API — for the live price open the live coin page or query the MCP endpoint <code>https://api.chainpulseee.lol/api/mcp</code>.</p>
  </section>
  <section class="section" style="margin-top:24px">
    <div class="panel" style="margin-top:0">
      <h3>{esc(symbol)} key stats (snapshot)</h3>
      <div class="kv">{stats}</div>
      {about}
      {'<p style="margin-top:14px">' + link_row + '</p>' if link_row else ''}
    </div>
    <p class="note">Snapshot generated {esc(snapshot_human)}. Data provided by <a href="https://www.coinlore.com/" target="_blank" rel="noopener">CoinLore</a> via the ChainPulse API — delayed/cached values, not financial advice.</p>
    <div class="cta">
      <a class="btn primary" href="/coin.html?id={esc(c.get('id'))}">Live {esc(symbol)} page</a>
      <a class="btn" href="/coins.html">All coins</a>
      <a class="btn" href="/mcp.html">Connect an agent</a>
    </div>
  </section>
</main>
{footer()}
</body>
</html>
"""


def defi_page(p, rank, snapshot_iso, snapshot_human):
    name = p.get("name") or "Protocol"
    slug = p["slug"]
    canonical = f"{SITE}/defi/{slug}.html"
    title = f"{name} TVL, category and chains — ChainPulse"
    desc = (f"{name} snapshot: TVL {fmt_usd(p.get('tvl'))}, 1d {fmt_pct(p.get('change1d'))}, "
            f"7d {fmt_pct(p.get('change7d'))}, category {p.get('category') or '—'}. "
            f"Snapshot {snapshot_human}. Live DeFi data via ChainPulse web, REST and MCP.")
    jsonld = json.dumps({
        "@context": "https://schema.org",
        "@type": "Dataset",
        "name": f"{name} TVL snapshot",
        "description": desc,
        "url": canonical,
        "creator": {"@type": "Organization", "name": "ChainPulse", "url": f"{SITE}/"},
        "isBasedOn": f"https://defillama.com/protocol/{slug}",
        "dateModified": snapshot_iso,
    }, ensure_ascii=False)
    desc_text = (p.get("description") or "").strip()
    about = f'<p style="color:var(--muted);line-height:1.65;margin-top:14px">{esc(desc_text[:600])}</p>' if desc_text else ""
    chain_names = p.get("chain_names") or []
    chain_line = ", ".join(chain_names[:10]) if chain_names else ""
    stats = "".join([
        kv("TVL", fmt_usd(p.get("tvl"))),
        kv("1d change", fmt_pct(p.get("change1d"))),
        kv("7d change", fmt_pct(p.get("change7d"))),
        kv("Category", p.get("category") or "—"),
        kv("Chains", fmt_num(p.get("chains")) if isinstance(p.get("chains"), (int, float)) else str(p.get("chains") or "—")),
        kv("Snapshot rank", f"#{rank}"),
    ])
    if chain_line:
        stats += kv("Top chains", chain_line)
    symbol = p.get("symbol")
    if symbol:
        stats = kv("Symbol", symbol) + stats
    return f"""{head(title, desc, canonical, jsonld)}
<body>
{header()}
<main>
  <section class="page-head">
    <p class="eyebrow">DeFi protocol snapshot</p>
    <h1>{esc(name)} <span class="grad">TVL</span></h1>
    <p>{esc(name)} ranked #{rank} by TVL at snapshot time{(' in the ' + p.get('category') + ' category') if p.get('category') else ''}. This page is a static snapshot generated {esc(snapshot_human)} from the ChainPulse API — for live TVL and history open the live DeFi page or query the MCP endpoint <code>https://api.chainpulseee.lol/api/mcp</code>.</p>
  </section>
  <section class="section" style="margin-top:24px">
    <div class="panel" style="margin-top:0">
      <h3>{esc(name)} key stats (snapshot)</h3>
      <div class="kv">{stats}</div>
      {about}
    </div>
    <p class="note">Snapshot generated {esc(snapshot_human)}. Data provided by <a href="https://defillama.com/" target="_blank" rel="noopener">DefiLlama</a> via the ChainPulse API — delayed/cached values, not financial advice.</p>
    <div class="cta">
      <a class="btn primary" href="/defi.html?protocol={esc(slug)}">Live {esc(name)} page</a>
      <a class="btn" href="/defi.html">All DeFi protocols</a>
      <a class="btn" href="/mcp.html">Connect an agent</a>
    </div>
  </section>
</main>
{footer()}
</body>
</html>
"""


def chain_names_from_detail(detail):
    chains = detail.get("chains") if isinstance(detail, dict) else None
    names = []
    if isinstance(chains, list):
        for ch in chains:
            if isinstance(ch, dict) and ch.get("name"):
                names.append(str(ch["name"]))
            elif isinstance(ch, str):
                names.append(ch)
    elif isinstance(chains, dict):
        names = [str(k) for k in chains.keys()]
    return names


def update_sitemap(paths, lastmod):
    sm = ROOT / "sitemap.xml"
    text = sm.read_text(encoding="utf-8") if sm.exists() else '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n</urlset>\n'
    # drop previous generated coin/defi entries (numeric ?id= pages are not in sitemap)
    text = re.sub(r'\s*<url>\s*<loc>https://chainpulseee\.lol/(?:coin|defi)/[^<]+</loc>.*?</url>', '', text, flags=re.S)
    entries = ""
    for p in paths:
        entries += (f"  <url>\n    <loc>{SITE}/{p}</loc>\n    <lastmod>{lastmod}</lastmod>\n"
                    f"    <changefreq>weekly</changefreq>\n    <priority>0.6</priority>\n  </url>\n")
    assert "</urlset>" in text
    text = text.replace("</urlset>", entries + "</urlset>", 1)
    sm.write_text(text, encoding="utf-8")


def main():
    now = datetime.now(timezone.utc)
    snapshot_iso = now.strftime("%Y-%m-%dT%H:%M:%SZ")
    snapshot_human = now.strftime("%Y-%m-%d %H:%M UTC")
    lastmod = now.strftime("%Y-%m-%d")

    coins_payload = fetch_json("/api/coins?page=1&size=20")
    coins = coins_payload.get("coins") or []
    defi_payload = fetch_json("/api/defi?limit=100")
    protocols = (defi_payload.get("protocols") or [])[:20]

    coin_dir, defi_dir = ROOT / "coin", ROOT / "defi"
    for d in (coin_dir, defi_dir):
        d.mkdir(parents=True, exist_ok=True)
        for old in d.glob("*.html"):
            old.unlink()

    paths = []
    seen = set()
    for row in coins[:20]:
        data = dict(row)
        try:
            detail = fetch_json(f"/api/coin?id={urllib.parse.quote(str(row.get('id')))}")
            if isinstance(detail, dict) and detail.get("name"):
                merged = dict(row)
                merged.update({k: v for k, v in detail.items() if v is not None})
                data = merged
        except Exception as e:
            print(f"warning: coin detail failed for {row.get('id')}: {e}", file=sys.stderr)
        slug = slugify(data.get("name") or data.get("symbol"))
        if slug in seen:
            slug = f"{slug}-{data.get('id')}"
        seen.add(slug)
        data["slug"] = slug
        rel = f"coin/{slug}.html"
        (ROOT / rel).write_text(coin_page(data, snapshot_iso, snapshot_human), encoding="utf-8")
        paths.append(rel)
        print("wrote", rel)

    seen = set()
    for i, row in enumerate(protocols, start=1):
        data = dict(row)
        slug = row.get("slug") or slugify(row.get("name"))
        slug = slugify(slug)
        if slug in seen:
            slug = f"{slug}-{i}"
        seen.add(slug)
        data["slug"] = slug
        try:
            detail = fetch_json(f"/api/protocol?slug={urllib.parse.quote(str(row.get('slug') or slug))}")
            if isinstance(detail, dict):
                if detail.get("description"):
                    data["description"] = detail["description"]
                names = chain_names_from_detail(detail)
                if names:
                    data["chain_names"] = names
        except Exception as e:
            print(f"warning: protocol detail failed for {slug}: {e}", file=sys.stderr)
        rel = f"defi/{slug}.html"
        (ROOT / rel).write_text(defi_page(data, i, snapshot_iso, snapshot_human), encoding="utf-8")
        paths.append(rel)
        print("wrote", rel)

    update_sitemap(paths, lastmod)
    print(f"done: {len(paths)} pages, sitemap updated (lastmod {lastmod})")
    subprocess.run(["node", str(ROOT / "scripts" / "build-worker.mjs")], check=True)


if __name__ == "__main__":
    main()
