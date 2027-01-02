import test from "node:test";
import assert from "node:assert/strict";
import { call, mockFetch, __test } from "./helpers.mjs";

test.beforeEach(() => { __test.cache.clear(); });

function upstreamMock({ emptyCoin = false, fail = false } = {}) {
  return mockFetch(async (url) => {
    if (fail) {
      return new Response("INTERNAL_SECRET_DETAIL_123", { status: 503 });
    }
    if (url.includes("/api/v2/ticker/")) {
      return { data: emptyCoin ? [] : [{ id: 90, name: "Bitcoin", symbol: "BTC", price_usd: 100 }] };
    }
    if (url.includes("/api/v2/tickers/")) return { data: [] };
    if (url.includes("/api/v2/coin/info/")) return { data: {} };
    if (url.includes("/api/v2/coin/ohlcv/")) return { data: [] };
    return { data: [] };
  });
}

test("MCP initialize honours requested protocolVersion and tools/list has 6 tools", async () => {
  const restore = upstreamMock();
  try {
    const env = {};
    const init = await call(env, "/api/mcp", {
      method: "POST",
      body: { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {} } },
    });
    assert.equal(init.status, 200);
    assert.equal(init.json.result.protocolVersion, "2025-06-18");
    assert.equal(init.json.result.serverInfo.name, "chainpulse");

    const fallback = await call(env, "/api/mcp", {
      method: "POST",
      body: { jsonrpc: "2.0", id: 2, method: "initialize", params: { protocolVersion: "1999-01-01" } },
    });
    assert.equal(fallback.json.result.protocolVersion, "2025-11-25");

    const list = await call(env, "/api/mcp", { method: "POST", body: { jsonrpc: "2.0", id: 3, method: "tools/list" } });
    assert.equal(list.json.result.tools.length, 6);
  } finally { restore(); }
});

test("MCP tool errors return result.isError:true, never JSON-RPC -32603", async () => {
  const restore = upstreamMock({ emptyCoin: true });
  try {
    const r = await call({}, "/api/mcp", {
      method: "POST",
      body: { jsonrpc: "2.0", id: 7, method: "tools/call", params: { name: "coin_detail", arguments: { id: "999999999" } } },
    });
    assert.equal(r.status, 200);
    assert.equal(r.json.error, undefined);
    assert.equal(r.json.result.isError, true);
    assert.match(r.json.result.content[0].text, /Coin not found/);

    const invalid = await call({}, "/api/mcp", {
      method: "POST",
      body: { jsonrpc: "2.0", id: 8, method: "tools/call", params: { name: "coin_detail", arguments: { id: "sol-solana" } } },
    });
    assert.equal(invalid.json.result.isError, true);
  } finally { restore(); }
});

test("MCP unknown tool is -32602, unknown method is -32601", async () => {
  const restore = upstreamMock();
  try {
    const a = await call({}, "/api/mcp", { method: "POST", body: { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "nope" } } });
    assert.equal(a.json.error.code, -32602);
    const b = await call({}, "/api/mcp", { method: "POST", body: { jsonrpc: "2.0", id: 2, method: "nope" } });
    assert.equal(b.json.error.code, -32601);
  } finally { restore(); }
});
