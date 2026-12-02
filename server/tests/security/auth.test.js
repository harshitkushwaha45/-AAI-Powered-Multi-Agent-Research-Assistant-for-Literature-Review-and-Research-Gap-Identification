import { describe, it, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import {
  hashPassword,
  verifyPassword,
  signAccessToken,
  verifyAccessToken,
  validateRegistrationInput,
  validateLoginInput,
} from "../../src/utils/authUtils.js";
import { createApp } from "../../src/app.js";
import { env } from "../../src/config/env.js";
import { User } from "../../src/models/User.js";
import { ResearchSession } from "../../src/models/ResearchSession.js";
import { GraphRepository } from "../../src/services/graphRepository.js";
import { Hypothesis } from "../../src/models/Hypothesis.js";

describe("Auth Utilities (scrypt & JWT)", () => {
  it("hashes passwords with unique salts and verifies accurately", async () => {
    const hash1 = await hashPassword("ResearchMind#2026");
    const hash2 = await hashPassword("ResearchMind#2026");

    assert.ok(hash1.startsWith("scrypt$"));
    assert.notEqual(hash1, hash2);
    assert.equal(await verifyPassword("ResearchMind#2026", hash1), true);
    assert.equal(await verifyPassword("WrongPassword123", hash1), false);
    assert.equal(await verifyPassword("ResearchMind#2026", "invalid-format"), false);
  });

  it("validates and normalizes registration and login inputs", () => {
    const validReg = validateRegistrationInput({
      name: "  <script>alert(1)</script>Ada Lovelace  ",
      email: "  ADA@Example.ORG ",
      password: "StrongPassword123",
    });
    assert.equal(validReg.valid, true);
    assert.equal(validReg.data.email, "ada@example.org");
    assert.ok(!validReg.data.name.includes("<script"));
    assert.equal(validReg.data.name, "alert(1)Ada Lovelace");

    const shortPass = validateRegistrationInput({
      name: "Ada",
      email: "ada@example.org",
      password: "short",
    });
    assert.equal(shortPass.valid, false);

    const badEmail = validateLoginInput({ email: "not-an-email", password: "StrongPassword123" });
    assert.equal(badEmail.valid, false);
  });

  it("signs and verifies HS256 JWT tokens and rejects tampering or alg=none", () => {
    const userId = new mongoose.Types.ObjectId();
    const token = signAccessToken({
      _id: userId,
      email: "ada@example.org",
      name: "Ada Lovelace",
      role: "user",
    });

    const decoded = verifyAccessToken(token);
    assert.equal(decoded.sub, String(userId));
    assert.equal(decoded.email, "ada@example.org");

    const tampered = `${token.slice(0, -4)}xxxx`;
    assert.throws(() => verifyAccessToken(tampered));

    const unsigned = jwt.sign({ sub: String(userId) }, null, { algorithm: "none" });
    assert.throws(() => verifyAccessToken(unsigned));
  });
});

describe("Auth Routes & Session Ownership Integration", () => {
  let server;
  let baseUrl;

  const ownerId = new mongoose.Types.ObjectId();
  const otherUserId = new mongoose.Types.ObjectId();
  const ownedSessionId = new mongoose.Types.ObjectId();
  const otherSessionId = new mongoose.Types.ObjectId();
  const legacySessionId = new mongoose.Types.ObjectId();
  const missingSessionId = new mongoose.Types.ObjectId();

  let usersByEmail;
  let usersById;
  let sessionsById;
  let lastSessionFilter;

  const originals = {
    userFindOne: User.findOne,
    userCreate: User.create,
    userUpdateOne: User.updateOne,
    userFindById: User.findById,
    sessionFindById: ResearchSession.findById,
    sessionFind: ResearchSession.find,
    graphGetSubgraph: GraphRepository.getSubgraph,
    hypothesisFind: Hypothesis.find,
  };

  function makeQuery(result) {
    return {
      select() {
        return this;
      },
      sort() {
        return this;
      },
      limit() {
        return this;
      },
      lean: async () => result,
      then(resolve, reject) {
        return Promise.resolve(result).then(resolve, reject);
      },
    };
  }

  before(async () => {
    const ownerHash = await hashPassword("OwnerPass#2026");

    User.findOne = (query) => {
      const user = usersByEmail.get(query?.email) || null;
      return makeQuery(user);
    };
    User.create = async (doc) => {
      const created = {
        _id: new mongoose.Types.ObjectId(),
        role: "user",
        createdAt: new Date(),
        ...doc,
      };
      usersByEmail.set(created.email, created);
      usersById.set(String(created._id), created);
      return created;
    };
    User.updateOne = async () => ({ acknowledged: true });
    User.findById = (id) => makeQuery(usersById.get(String(id)) || null);

    ResearchSession.findById = (id) => makeQuery(sessionsById.get(String(id)) || null);
    ResearchSession.find = (filter) => {
      lastSessionFilter = filter;
      const list = Array.from(sessionsById.values()).filter(
        (s) => s.userId && String(s.userId) === String(filter?.userId)
      );
      return makeQuery(list);
    };

    GraphRepository.getSubgraph = async () => ({ nodes: [], edges: [] });
    Hypothesis.find = () => makeQuery([]);

    usersByEmail = new Map([
      [
        "owner@example.org",
        {
          _id: ownerId,
          name: "Owner Researcher",
          email: "owner@example.org",
          passwordHash: ownerHash,
          role: "user",
          createdAt: new Date(),
        },
      ],
    ]);
    usersById = new Map([[String(ownerId), usersByEmail.get("owner@example.org")]]);

    const app = createApp();
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const address = server.address();
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  beforeEach(() => {
    lastSessionFilter = null;
    sessionsById = new Map([
      [
        String(ownedSessionId),
        { _id: ownedSessionId, userId: ownerId, topic: "Owned Topic", status: "completed" },
      ],
      [
        String(otherSessionId),
        { _id: otherSessionId, userId: otherUserId, topic: "Other Topic", status: "completed" },
      ],
      [
        String(legacySessionId),
        { _id: legacySessionId, topic: "Legacy Unowned Topic", status: "completed" },
      ],
    ]);
  });

  after(async () => {
    User.findOne = originals.userFindOne;
    User.create = originals.userCreate;
    User.updateOne = originals.userUpdateOne;
    User.findById = originals.userFindById;
    ResearchSession.findById = originals.sessionFindById;
    ResearchSession.find = originals.sessionFind;
    GraphRepository.getSubgraph = originals.graphGetSubgraph;
    Hypothesis.find = originals.hypothesisFind;

    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  async function request(path, options = {}) {
    const res = await fetch(`${baseUrl}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {}),
      },
    });
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : null };
  }

  it("keeps /api/health public while protecting /api/auth/me", async () => {
    const health = await request("/api/health");
    assert.equal(health.status, 200);
    assert.equal(health.body.status, "ok");

    const unauthMe = await request("/api/auth/me");
    assert.equal(unauthMe.status, 401);
  });

  it("registers a new user, blocks duplicates, and logs in safely", async () => {
    const reg = await request("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        name: "New Researcher",
        email: "new.user@example.org",
        password: "SecurePassword#99",
      }),
    });
    assert.equal(reg.status, 201);
    assert.ok(reg.body.token);
    assert.equal(reg.body.user.email, "new.user@example.org");
    assert.equal("passwordHash" in reg.body.user, false);

    const dup = await request("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        name: "Duplicate",
        email: "new.user@example.org",
        password: "SecurePassword#99",
      }),
    });
    assert.equal(dup.status, 409);

    const badLogin = await request("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email: "new.user@example.org", password: "WrongPassword" }),
    });
    assert.equal(badLogin.status, 401);

    const goodLogin = await request("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email: "new.user@example.org", password: "SecurePassword#99" }),
    });
    assert.equal(goodLogin.status, 200);
    assert.ok(goodLogin.body.token);

    const me = await request("/api/auth/me", {
      headers: { Authorization: `Bearer ${goodLogin.body.token}` },
    });
    assert.equal(me.status, 200);
    assert.equal(me.body.user.email, "new.user@example.org");
  });

  it("enforces authentication and personal workspace ownership across research, graph, hypotheses, and session backtests", async () => {
    const ownerToken = signAccessToken({
      _id: ownerId,
      email: "owner@example.org",
      name: "Owner Researcher",
      role: "user",
    });
    const authHeader = { Authorization: `Bearer ${ownerToken}` };

    // Anonymous callers rejected on session/graph/hypotheses endpoints
    assert.equal((await request("/api/research")).status, 401);
    assert.equal((await request("/api/research", { method: "POST", body: JSON.stringify({ topic: "Test Topic" }) })).status, 401);
    assert.equal((await request(`/api/research/${ownedSessionId}`)).status, 401);
    assert.equal((await request(`/api/graph/${ownedSessionId}`)).status, 401);
    assert.equal((await request(`/api/hypotheses/${ownedSessionId}`)).status, 401);
    assert.equal(
      (await request("/api/evaluations/run", {
        method: "POST",
        body: JSON.stringify({ sessionId: String(ownedSessionId) }),
      })).status,
      401
    );

    // Authenticated user lists only their own sessions
    const listRes = await request("/api/research", { headers: authHeader });
    assert.equal(listRes.status, 200);
    assert.equal(String(lastSessionFilter.userId), String(ownerId));
    assert.equal(listRes.body.length, 1);
    assert.equal(String(listRes.body[0]._id), String(ownedSessionId));

    // Owner can access their own session, graph, and hypotheses
    assert.equal((await request(`/api/research/${ownedSessionId}`, { headers: authHeader })).status, 200);
    assert.equal((await request(`/api/graph/${ownedSessionId}`, { headers: authHeader })).status, 200);
    assert.equal((await request(`/api/hypotheses/${ownedSessionId}`, { headers: authHeader })).status, 200);

    // Other user's session and unowned legacy session are forbidden
    assert.equal((await request(`/api/research/${otherSessionId}`, { headers: authHeader })).status, 403);
    assert.equal((await request(`/api/graph/${otherSessionId}`, { headers: authHeader })).status, 403);
    assert.equal((await request(`/api/hypotheses/${otherSessionId}`, { headers: authHeader })).status, 403);
    assert.equal((await request(`/api/research/${legacySessionId}`, { headers: authHeader })).status, 403);
    assert.equal(
      (await request("/api/evaluations/run", {
        method: "POST",
        headers: authHeader,
        body: JSON.stringify({ sessionId: String(otherSessionId) }),
      })).status,
      403
    );

    // Non-existent session returns 404
    assert.equal((await request(`/api/research/${missingSessionId}`, { headers: authHeader })).status, 404);
  });

  it("does not persist a user if JWT_SECRET is misconfigured in production", async () => {
    const prevNodeEnv = env.nodeEnv;
    const prevJwtSecret = env.jwtSecret;
    env.nodeEnv = "production";
    env.jwtSecret = "";

    try {
      const res = await request("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({
          name: "Fail Fast User",
          email: "failfast@example.org",
          password: "StrongPassword#99",
        }),
      });
      assert.equal(res.status, 500);
      assert.equal(usersByEmail.has("failfast@example.org"), false);
    } finally {
      env.nodeEnv = prevNodeEnv;
      env.jwtSecret = prevJwtSecret;
    }
  });
});
