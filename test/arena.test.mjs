import test from "node:test";
import assert from "node:assert/strict";
import { call, makeEnv, registerAgent, auth, coinloreMock, __test } from "./helpers.mjs";

test.beforeEach(() => { __test.cache.clear(); });

test("Arena: registration issues key, 10000 USD, and enforces rate limit", async (t) => {
  const restore = coinloreMock(100);
  t.after(restore);
  const env = makeEnv();
  const reg = await registerAgent(env, "Alpha Bot", { "cf-connecting-ip": "1.2.3.4" });
  assert.equal(reg.status, 201);
  assert.match(reg.json.apiKey, /^cp_arena_[0-9a-f]{48}$/);
  assert.equal(reg.json.balanceUsd, 10000);
  assert.equal(reg.json.currency, "USD_VIRTUAL");

  const portfolio = await call(env, "/api/arena/portfolio", { headers: auth(reg.json.apiKey) });
  assert.equal(portfolio.status, 200);
  assert.equal(portfolio.json.cashUsd, 10000);
  assert.equal(portfolio.json.positions.length, 0);

  for (let i = 0; i < 4; i++) {
    const r = await registerAgent(env, "Bot " + i, { "cf-connecting-ip": "1.2.3.4" });
    assert.equal(r.status, 201);
  }
  const limited = await registerAgent(env, "Bot 5", { "cf-connecting-ip": "1.2.3.4" });
  assert.equal(limited.status, 429);
  assert.equal(limited.json.code, "rate_limited");
});

test("Arena: buy/sell apply 0.1% fee and reject insufficient cash / position", async (t) => {
  const restore = coinloreMock(100);
  t.after(restore);
  const env = makeEnv();
  const { json: reg } = await registerAgent(env);

  const buy = await call(env, "/api/arena/trade", {
    method: "POST",
    headers: auth(reg.apiKey),
    body: { id: "90", side: "buy", usdAmount: 1000 },
  });
  assert.equal(buy.status, 201);
  assert.equal(buy.json.trade.feeUsd, 1);
  assert.equal(buy.json.trade.qty, 9.99);
  assert.equal(buy.json.cashUsd, 9000);

  const tooMuch = await call(env, "/api/arena/trade", {
    method: "POST", headers: auth(reg.apiKey),
    body: { id: "90", side: "buy", usdAmount: 9000.01 },
  });
  assert.equal(tooMuch.status, 400);
  assert.equal(tooMuch.json.code, "insufficient_funds");

  const sellTooMuch = await call(env, "/api/arena/trade", {
    method: "POST", headers: auth(reg.apiKey),
    body: { id: "90", side: "sell", usdAmount: 1000 },
  });
  assert.equal(sellTooMuch.status, 400);
  assert.equal(sellTooMuch.json.code, "insufficient_position");

  const sell = await call(env, "/api/arena/trade", {
    method: "POST", headers: auth(reg.apiKey),
    body: { id: "90", side: "sell", usdAmount: 499.5 },
  });
  assert.equal(sell.status, 201);
  assert.equal(sell.json.trade.feeUsd, 0.5);
  assert.equal(sell.json.cashUsd, 9499); // 9000 + (499.5 - 0.5)

  const history = await call(env, "/api/arena/history", { headers: auth(reg.apiKey) });
  assert.equal(history.json.trades.length, 2);
  assert.equal(history.json.trades[0].side, "sell");
});

test("Arena: concurrent buys never drive cash below zero", async (t) => {
  // Random small latency forces requests to overlap during price resolution.
  const restore = coinloreMock(100, 4);
  t.after(restore);
  const env = makeEnv();
  const { json: reg } = await registerAgent(env);

  const results = await Promise.all(
    Array.from({ length: 15 }, () =>
      call(env, "/api/arena/trade", {
        method: "POST",
        headers: auth(reg.apiKey),
        body: { id: "90", side: "buy", usdAmount: 1000 },
      })),
  );
  const ok = results.filter((r) => r.status === 201);
  const rejected = results.filter((r) => r.status === 400 && r.json.code === "insufficient_funds");
  assert.equal(ok.length, 10);
  assert.equal(rejected.length, 5);

  const portfolio = await call(env, "/api/arena/portfolio", { headers: auth(reg.apiKey) });
  assert.equal(portfolio.json.cashUsd, 0);
  assert.ok(portfolio.json.cashUsd >= 0);
  assert.equal(portfolio.json.tradesCount, 10);
});

test("Arena: missing bindings and KV/DO outages fail closed with 503", async (t) => {
  const restore = coinloreMock(100);
  t.after(restore);
  const noBindings = await call({}, "/api/arena/register", { method: "POST", body: { name: "X" } });
  assert.equal(noBindings.status, 503);
  assert.equal(noBindings.json.code, "unavailable");
  assert.equal(noBindings.json.detail, undefined);

  const noKv = await call({ ARENA_DO: makeEnv().ARENA_DO }, "/api/arena/register", { method: "POST", body: { name: "X" } });
  assert.equal(noKv.status, 503);

  const noDo = await call({ ARENA_KV: makeEnv().ARENA_KV }, "/api/arena/register", { method: "POST", body: { name: "X" } });
  assert.equal(noDo.status, 503);

  const env = makeEnv();
  const { json: reg } = await registerAgent(env);
  env.ARENA_KV.failGet = true;
  const authFail = await call(env, "/api/arena/portfolio", { headers: auth(reg.apiKey) });
  assert.equal(authFail.status, 503);
  assert.equal(authFail.json.code, "unavailable");
  assert.equal(authFail.json.detail, undefined);

  const listFail = await call(env, "/api/arena/leaderboard");
  assert.equal(listFail.status, 503);

  env.ARENA_KV.failGet = false;
  env.ARENA_DO.failFetch = true;
  const doFail = await call(env, "/api/arena/trade", {
    method: "POST", headers: auth(reg.apiKey),
    body: { id: "90", side: "buy", usdAmount: 10 },
  });
  assert.equal(doFail.status, 503);
});

test("Arena: legacy KV agent is migrated once into its Durable Object", async (t) => {
  const restore = coinloreMock(100);
  t.after(restore);
  const env = makeEnv();
  const reg = await registerAgent(env, "Legacy");
  const keyHash = [...env.ARENA_KV.data.keys()].find((k) => k.startsWith("key:"));
  const legacyTrades = [{ coinId: "90", symbol: "BTC", side: "buy", usdAmount: 100, qty: 0.999, price: 100, feeUsd: 0.1, ts: new Date().toISOString() }];
  env.ARENA_KV.data.set(keyHash, reg.json.agentId);
  env.ARENA_KV.data.set("agent:" + reg.json.agentId, JSON.stringify({ id: reg.json.agentId, name: "Legacy", keyHash: keyHash.slice(4), cash: 9900, createdAt: new Date().toISOString() }));
  env.ARENA_KV.data.set("trades:" + reg.json.agentId, JSON.stringify(legacyTrades));
  // Simulate a pre-DO agent: clear the DO state that registration created.
  const stub = env.ARENA_DO.get(reg.json.agentId);
  env.ARENA_DO.instances.delete(reg.json.agentId);

  const p = await call(env, "/api/arena/portfolio", { headers: auth(reg.json.apiKey) });
  assert.equal(p.status, 200);
  assert.equal(p.json.cashUsd, 9900);
  assert.equal(p.json.tradesCount, 1);
  const trade = await call(env, "/api/arena/trade", {
    method: "POST", headers: auth(reg.json.apiKey),
    body: { id: "90", side: "buy", usdAmount: 100 },
  });
  assert.equal(trade.status, 201);
  assert.equal(trade.json.cashUsd, 9800);
});

test("Arena: leaderboard reads consistent state from agent Durable Objects", async (t) => {
  const restore = coinloreMock(100);
  t.after(restore);
  const env = makeEnv();
  const a = await registerAgent(env, "First");
  await call(env, "/api/arena/trade", { method: "POST", headers: auth(a.json.apiKey), body: { id: "90", side: "buy", usdAmount: 1000 } });
  const b = await registerAgent(env, "Second");
  const board = await call(env, "/api/arena/leaderboard");
  assert.equal(board.status, 200);
  assert.equal(board.json.agents.length, 2);
  assert.equal(board.json.agents[0].name, "Second");
  assert.equal(board.json.agents[0].equityUsd, 10000);
  assert.equal(board.json.agents[1].name, "First");
  assert.equal(board.json.agents[1].trades, 1);
  assert.ok(b.json.apiKey);
});
