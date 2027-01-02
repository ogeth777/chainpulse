import test from "node:test";
import assert from "node:assert/strict";
import { call, mockFetch, __test } from "./helpers.mjs";

test.beforeEach(() => { __test.cache.clear(); });

test("cleanId and cleanSlug reject garbage", () => {
  assert.equal(__test.cleanId("90"), "90");
  assert.throws(() => __test.cleanId("sol-solana"), /numeric/);
  assert.throws(() => __test.cleanId("../etc/passwd"), /numeric/);
  assert.equal(__test.cleanSlug("Aave-V3"), "aave-v3");
  assert.throws(() => __test.cleanSlug("../etc"), /Invalid protocol slug/);
  assert.throws(() => __test.cleanSlug("bad!slug"), /Invalid protocol slug/);
});

test("REST: 400 on invalid id/slug, 404 on missing coin, no upstream detail leakage", async () => {
  const restore = mockFetch(async (url) => {
    if (url.includes("/api/v2/ticker/")) return { data: [] };
    if (url.includes("/api/v2/coin/")) return { data: {} };
    return { data: [] };
  });
  try {
    const badId = await call({}, "/api/coin?id=sol-solana");
    assert.equal(badId.status, 400);
    assert.equal(badId.json.code, "invalid_id");

    const badSlug = await call({}, "/api/protocol?slug=../secret");
    assert.equal(badSlug.status, 400);
    assert.equal(badSlug.json.code, "invalid_slug");

    const missing = await call({}, "/api/coin?id=999999999");
    assert.equal(missing.status, 404);
    assert.equal(missing.json.code, "not_found");
    assert.equal(missing.json.detail, undefined);
  } finally { restore(); }
});

test("REST: upstream failure returns 502 without upstream detail", async () => {
  const restore = mockFetch(() => new Response("INTERNAL_SECRET_DETAIL_123", { status: 503 }));
  try {
    const r = await call({}, "/api/coin?id=90");
    assert.equal(r.status, 502);
    assert.equal(r.json.code, "upstream");
    assert.equal(r.json.detail, undefined);
    assert.equal(JSON.stringify(r.json).includes("INTERNAL_SECRET_DETAIL"), false);
  } finally { restore(); }
});
