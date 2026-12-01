// Gateway admin-token behaviour — run offline with `node --test`.
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createGatewayCore } from "../gateway/next-core.mjs";

const saved = { NODE_ENV: process.env.NODE_ENV, GATEWAY_ADMIN_TOKEN: process.env.GATEWAY_ADMIN_TOKEN };
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "gw-"));
afterEach(() => {
  for (const [k, v] of Object.entries(saved)) {
    if (v === undefined) delete process.env[k]; else process.env[k] = v;
  }
});

test("production without GATEWAY_ADMIN_TOKEN disables admin and logs nothing", async () => {
  process.env.NODE_ENV = "production";
  delete process.env.GATEWAY_ADMIN_TOKEN;
  const logged = [];
  const original = console.log;
  console.log = (...args) => logged.push(args.join(" "));
  try {
    const dir = tmp();
    const handle = createGatewayCore({ dataDir: dir });
    const res = await handle("GET", "/gateway/admin/keys", { "x-gateway-admin": "" });
    assert.equal(res.status, 503);
    assert.equal(logged.some((l) => l.includes("admin token")), false);
    assert.equal(fs.existsSync(path.join(dir, "gateway.json")), false);
  } finally {
    console.log = original;
  }
});

test("a configured token is required and checked", async () => {
  process.env.NODE_ENV = "production";
  process.env.GATEWAY_ADMIN_TOKEN = "configured-token-123";
  const handle = createGatewayCore({ dataDir: tmp() });
  assert.equal((await handle("GET", "/gateway/admin/keys", {})).status, 401);
  assert.equal((await handle("GET", "/gateway/admin/keys", { "x-gateway-admin": "wrong" })).status, 401);
  assert.equal((await handle("GET", "/gateway/admin/keys", { "x-gateway-admin": "configured-token-123" })).status, 200);
});

test("issued keys work, are scoped, and can be revoked", async () => {
  process.env.GATEWAY_ADMIN_TOKEN = "t";
  const handle = createGatewayCore({ dataDir: tmp() });
  const admin = { "x-gateway-admin": "t" };
  assert.equal((await handle("GET", "/gateway/v1/ping", {})).status, 401);
  const created = await handle("POST", "/gateway/admin/keys", admin, { name: "ci", scopes: ["stats:read"] });
  assert.equal(created.status, 200);
  const key = { "x-api-key": created.body.key };
  assert.equal((await handle("GET", "/gateway/v1/status", key)).status, 200);
  assert.equal((await handle("PUT", `/gateway/admin/keys/${created.body.id}/toggle`, admin)).status, 200);
  assert.equal((await handle("GET", "/gateway/v1/ping", key)).status, 403);
});
