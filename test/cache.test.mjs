import test from "node:test";
import assert from "node:assert/strict";
import { mockFetch, __test } from "./helpers.mjs";

test.beforeEach(() => { __test.cache.clear(); __test.inflight.clear(); });

test("fetchJson cache is capped at CACHE_MAX", async () => {
  const restore = mockFetch(() => ({ data: [1] }));
  try {
    for (let i = 0; i < __test.CACHE_MAX + 25; i++) {
      await __test.fetchJson(`https://api.coinlore.net/api/v2/ticker/?id=${i}`, 60000);
    }
    assert.ok(__test.cache.size <= __test.CACHE_MAX);
    assert.equal(__test.cache.size, __test.CACHE_MAX);
  } finally { restore(); }
});

test("cacheSweep removes expired TTL entries", async () => {
  const restore = mockFetch(() => ({ data: [2] }));
  try {
    await __test.fetchJson("https://api.coinlore.net/api/v2/ticker/?id=expire", 10);
    await __test.fetchJson("https://api.coinlore.net/api/v2/ticker/?id=fresh", 600000);
    assert.equal(__test.cache.size, 2);
    await new Promise((r) => setTimeout(r, 25));
    __test.cacheSweep();
    assert.equal(__test.cache.size, 1);
    assert.ok(__test.cache.has("https://api.coinlore.net/api/v2/ticker/?id=fresh"));
  } finally { restore(); }
});

test("fetchJson coalesces simultaneous identical requests into one upstream call", async () => {
  let calls = 0;
  const restore = mockFetch(async () => {
    calls++;
    await new Promise((r) => setTimeout(r, 20));
    return { data: [{ id: 90, merged: true }] };
  });
  try {
    const url = "https://api.coinlore.net/api/v2/ticker/?id=90";
    const results = await Promise.all(Array.from({ length: 10 }, () => __test.fetchJson(url, 60000)));
    assert.equal(calls, 1);
    assert.equal(results.length, 10);
    for (const r of results) assert.deepEqual(r, { data: [{ id: 90, merged: true }] });
    assert.equal(__test.inflight.size, 0);
    // Subsequent call hits cache, still one upstream call.
    await __test.fetchJson(url, 60000);
    assert.equal(calls, 1);
  } finally { restore(); }
});
