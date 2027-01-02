import worker, { ArenaAgent, __test } from "../worker.js";

export { worker, ArenaAgent, __test };

export function mockFetch(handler) {
  const orig = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    const url = typeof input === "string" ? input : input.url;
    const value = await handler(url, init);
    if (value instanceof Response) return value;
    return new Response(JSON.stringify(value), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  };
  return () => {
    globalThis.fetch = orig;
    __test.cache.clear();
  };
}

export function coinloreMock(price = 100, delayMs = 0) {
  return mockFetch(async (url) => {
    if (delayMs) await new Promise((r) => setTimeout(r, delayMs));
    if (url.includes("/api/v2/ticker/")) {
      return { data: [{ id: 90, name: "Bitcoin", symbol: "BTC", price_usd: price }] };
    }
    if (url.includes("/api/v2/tickers/")) {
      return { data: [{ id: 90, name: "Bitcoin", symbol: "BTC", price_usd: price }] };
    }
    if (url.includes("/api/v2/coin/info/")) return { data: {} };
    if (url.includes("/api/v2/coin/ohlcv/")) return { data: [] };
    return { data: [] };
  });
}

export function makeKV(initial = {}) {
  const data = new Map(Object.entries(initial).map(([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)]));
  return {
    data,
    failGet: false,
    failPut: false,
    async get(k, type) {
      if (this.failGet) throw new Error("KV outage");
      const v = data.get(k);
      if (v === undefined) return null;
      return type === "json" ? JSON.parse(v) : v;
    },
    async put(k, v) {
      if (this.failPut) throw new Error("KV outage");
      data.set(k, typeof v === "string" ? v : JSON.stringify(v));
    },
    async delete(k) { data.delete(k); },
    async list({ prefix } = {}) {
      if (this.failGet) throw new Error("KV outage");
      return { keys: [...data.keys()].filter((k) => !prefix || k.startsWith(prefix)).map((name) => ({ name })) };
    },
  };
}

export function makeDO() {
  const instances = new Map();
  return {
    instances,
    failFetch: false,
    idFromName(name) { return name; },
    get(id) {
      if (!instances.has(id)) {
        const store = new Map();
        const state = {
          storage: {
            async get(k) { return store.has(k) ? structuredClone(store.get(k)) : null; },
            async put(k, v) { store.set(k, structuredClone(v)); },
          },
        };
        instances.set(id, new ArenaAgent(state, {}, {}));
      }
      const agent = instances.get(id);
      if (this.failFetch) {
        return { fetch: async () => new Response("DO outage", { status: 503 }) };
      }
      // Cloudflare DO stubs normalize string URLs into Request objects.
      return {
        fetch: (input, init) =>
          agent.fetch(typeof input === "string" ? new Request(input, init) : input),
      };
    },
  };
}

export function makeEnv() {
  return { ARENA_KV: makeKV(), ARENA_DO: makeDO() };
}

export async function call(env, path, opts = {}) {
  const req = new Request("https://chainpulseee.lol" + path, {
    method: opts.method || "GET",
    headers: { "content-type": "application/json", ...(opts.headers || {}) },
    body: opts.body === undefined ? undefined : (typeof opts.body === "string" ? opts.body : JSON.stringify(opts.body)),
  });
  const res = await worker.fetch(req, env, {});
  let json = null;
  try { json = await res.json(); } catch {}
  return { status: res.status, json, res };
}

export async function registerAgent(env, name = "TestAgent", headers = {}) {
  const r = await call(env, "/api/arena/register", { method: "POST", body: { name }, headers });
  return r;
}

export const auth = (apiKey) => ({ authorization: "Bearer " + apiKey });
