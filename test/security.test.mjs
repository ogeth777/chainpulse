import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { call, makeEnv, __test } from "./helpers.mjs";

test.beforeEach(() => { __test.cache.clear(); });

test("Waitlist persists email server-side in KV with validation and rate limit", async (t) => {
  t.after(() => {});
  const env = makeEnv();
  const bad = await call(env, "/api/waitlist", { method: "POST", body: { email: "not-an-email" } });
  assert.equal(bad.status, 400);
  assert.equal(bad.json.code, "invalid_email");

  const ok = await call(env, "/api/waitlist", {
    method: "POST", headers: { "cf-connecting-ip": "9.9.9.9" },
    body: { email: "User@Example.COM" },
  });
  assert.equal(ok.status, 201);
  assert.equal(ok.json.ok, true);
  const stored = [...env.ARENA_KV.data.values()].map((v) => JSON.parse(v));
  assert.ok(stored.some((v) => v.email === "user@example.com"));

  for (let i = 0; i < 4; i++) {
    const r = await call(env, "/api/waitlist", {
      method: "POST", headers: { "cf-connecting-ip": "9.9.9.9" },
      body: { email: `u${i}@example.com` },
    });
    assert.equal(r.status, 201);
  }
  const limited = await call(env, "/api/waitlist", {
    method: "POST", headers: { "cf-connecting-ip": "9.9.9.9" },
    body: { email: "six@example.com" },
  });
  assert.equal(limited.status, 429);

  const noKv = await call({}, "/api/waitlist", { method: "POST", body: { email: "a@b.com" } });
  assert.equal(noKv.status, 503);
});

test("Security headers are present on static, JSON, and error responses", async () => {
  const env = makeEnv();
  const page = await call(env, "/index.html");
  const api = await call(env, "/api/arena/leaderboard");
  const notFound = await call(env, "/definitely-missing.html");
  for (const r of [page, api, notFound]) {
    const h = r.res.headers;
    assert.match(h.get("strict-transport-security") || "", /max-age=/);
    assert.equal(h.get("x-frame-options"), "DENY");
    assert.match(h.get("permissions-policy") || "", /camera=\(\)/);
    assert.match(h.get("content-security-policy") || "", /frame-ancestors 'none'/);
    assert.equal(h.get("x-content-type-options"), "nosniff");
  }
});

test("Upstream hrefs are https-only and legacy api/ directory is gone", () => {
  assert.equal(existsSync("api"), false);
  for (const f of ["app.js", "coin.js", "defi.js", "dex.js"]) {
    const src = readFileSync(f, "utf8");
    assert.match(src, /u\.protocol === 'https:'/, `${f} must enforce https on URLs`);
    assert.doesNotMatch(src, /href="'\s*\+\s*esc\(/, `${f} must not embed raw esc() in an href`);
  }
  const sample = readFileSync("app.js", "utf8");
  assert.doesNotMatch(sample, /sol-solana|bnb-bnb|ada-cardano/);
  assert.match(readFileSync("watchlist.js", "utf8"), /\/\^\\d\+\$\//);
});
