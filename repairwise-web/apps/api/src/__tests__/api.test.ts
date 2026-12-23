import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { AddressInfo } from "node:net";
import { hashPassword, verifyPassword } from "../lib/password.js";
import { signAuthToken, verifyAuthToken } from "../lib/jwt.js";
import { createApp } from "../app.js";

describe("Security primitives", () => {
  it("hashes and verifies passwords with scrypt and random salt", () => {
    const hash1 = hashPassword("RepairWise#2026");
    const hash2 = hashPassword("RepairWise#2026");
    assert.notEqual(hash1, hash2);
    assert.equal(verifyPassword("RepairWise#2026", hash1), true);
    assert.equal(verifyPassword("wrong-password", hash1), false);
    assert.equal(verifyPassword("RepairWise#2026", "malformed"), false);
  });

  it("signs and verifies JWT payloads with role claims", () => {
    const token = signAuthToken({
      sub: "user_123",
      email: "user@repairwise.test",
      role: "USER",
    });
    const decoded = verifyAuthToken(token);
    assert.equal(decoded.sub, "user_123");
    assert.equal(decoded.email, "user@repairwise.test");
    assert.equal(decoded.role, "USER");

    assert.throws(() => verifyAuthToken(token + "tamper"));
  });
});

describe("HTTP API & RBAC boundaries", () => {
  let server: http.Server;
  let baseUrl: string;

  before(async () => {
    const app = createApp();
    server = app.listen(0);
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const addr = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  });

  it("GET /api/v1/health returns service status", async () => {
    const res = await fetch(`${baseUrl}/api/v1/health`);
    assert.equal(res.status, 200);
    const data = (await res.json()) as { service: string; status: string; database: string };
    assert.equal(data.service, "repairwise-api");
    assert.equal(data.status, "ok");
    assert.ok(["connected", "disconnected"].includes(data.database));
  });

  it("rejects invalid registration payloads via Zod", async () => {
    const res = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "not-an-email", password: "123", fullName: "A" }),
    });
    assert.equal(res.status, 400);
    const data = (await res.json()) as { error: string };
    assert.equal(data.error, "Validation error");
  });

  it("blocks unauthenticated access to /api/v1/auth/me and /api/v1/admin/overview", async () => {
    const meRes = await fetch(`${baseUrl}/api/v1/auth/me`);
    assert.equal(meRes.status, 401);

    const adminRes = await fetch(`${baseUrl}/api/v1/admin/overview`);
    assert.equal(adminRes.status, 401);
  });

  it("enforces ADMIN role on /api/v1/admin/overview (returns 403 for USER role)", async () => {
    const userToken = signAuthToken({
      sub: "user_456",
      email: "consumer@repairwise.test",
      role: "USER",
    });

    const res = await fetch(`${baseUrl}/api/v1/admin/overview`, {
      headers: { Authorization: `Bearer ${userToken}` },
    });
    assert.equal(res.status, 403);
  });

  it("returns 404 JSON on unknown routes", async () => {
    const res = await fetch(`${baseUrl}/api/v1/nonexistent`);
    assert.equal(res.status, 404);
  });
});
