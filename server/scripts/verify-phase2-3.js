import 'dotenv/config';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import WebSocket from 'ws';
import { connectDB } from '../src/config/db.js';
import Match from '../src/models/Match.js';
import Ball from '../src/models/Ball.js';
import User from '../src/models/User.js';

const PORT = Number(process.env.PORT) || 5000;
const BASE_URL = process.env.VERIFY_BASE_URL || `http://127.0.0.1:${PORT}`;
const WS_URL = BASE_URL.replace(/^http/, 'ws');

const STAMP = Date.now();
const TEMP_MATCH_ID = `verify-${STAMP}`;
const FAN_EMAIL = `fan-${STAMP}@krikbuzz.local`;
const ADMIN_EMAIL = `admin-${STAMP}@krikbuzz.local`;
const PASSWORD = 'Password123!';

async function reqJson(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body };
}

function openWsClient(matchId, since) {
  return new Promise((resolve, reject) => {
    const messages = [];
    const waiters = [];
    const ws = new WebSocket(`${WS_URL}/ws?matchId=${matchId}&since=${since}`);

    const flushWaiters = () => {
      for (let i = waiters.length - 1; i >= 0; i--) {
        const w = waiters[i];
        if (messages.length >= w.count) {
          clearTimeout(w.timer);
          waiters.splice(i, 1);
          w.resolve(messages.slice(0, w.count));
        }
      }
    };

    ws.on('message', (data) => {
      messages.push(JSON.parse(data.toString()));
      flushWaiters();
    });

    ws.on('open', () => {
      resolve({
        ws,
        messages,
        waitForCount(count, timeoutMs = 6000) {
          if (messages.length >= count) {
            return Promise.resolve(messages.slice(0, count));
          }
          return new Promise((res, rej) => {
            const timer = setTimeout(() => {
              rej(
                new Error(
                  `Timed out waiting for ${count} WS message(s); got ${messages.length}`
                )
              );
            }, timeoutMs);
            waiters.push({ count, timer, resolve: res });
          });
        },
      });
    });

    ws.on('error', reject);
  });
}

async function main() {
  console.log(`[verify:live] Connecting to ${BASE_URL} (ws: ${WS_URL}/ws)`);

  await connectDB();

  let wsClient = null;
  try {
    // 1. GET /api/matches includes seeded demo match
    const matchesRes = await reqJson('/api/matches');
    assert.equal(matchesRes.status, 200, 'Expected GET /api/matches 200');
    assert.ok(Array.isArray(matchesRes.body.matches), 'Expected matches array');
    assert.ok(
      matchesRes.body.matches.some((m) => m.matchId === 'demo'),
      "Expected seeded 'demo' match in GET /api/matches"
    );
    console.log('[verify:live] GET /api/matches OK (includes demo)');

    // Create temporary match so demo stays untouched
    await Match.create({
      matchId: TEMP_MATCH_ID,
      title: 'Verification T20',
      teamA: { name: 'India XI', shortName: 'IND' },
      teamB: { name: 'Australia XI', shortName: 'AUS' },
      status: 'upcoming',
      venue: 'Test Ground',
      oversLimit: 20,
      innings: 1,
      legalBalls: 0,
      score: { runs: 0, wickets: 0, overs: 0, balls: 0 },
    });

    // 2. Unauthenticated simulate -> 401
    const unauth = await reqJson(`/api/matches/${TEMP_MATCH_ID}/simulate`, {
      method: 'POST',
      body: JSON.stringify({ action: 'ball' }),
    });
    assert.equal(unauth.status, 401, 'Expected 401 without token');
    console.log('[verify:live] Unauthenticated /simulate -> 401 OK');

    // 3. Fan signup -> simulate -> 403
    const fanSignup = await reqJson('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ name: 'Fan Tester', email: FAN_EMAIL, password: PASSWORD }),
    });
    assert.equal(fanSignup.status, 201);
    const fanToken = fanSignup.body.token;

    const fanSim = await reqJson(`/api/matches/${TEMP_MATCH_ID}/simulate`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${fanToken}` },
      body: JSON.stringify({ action: 'ball' }),
    });
    assert.equal(fanSim.status, 403, 'Expected fan to get 403 on /simulate');
    console.log('[verify:live] Fan /simulate -> 403 OK');

    // 4. Create admin user (signup + promote directly in Atlas for test)
    const adminSignup = await reqJson('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ name: 'Admin Tester', email: ADMIN_EMAIL, password: PASSWORD }),
    });
    assert.equal(adminSignup.status, 201);
    await User.updateOne({ email: ADMIN_EMAIL }, { $set: { role: 'admin' } });

    const adminLogin = await reqJson('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: ADMIN_EMAIL, password: PASSWORD }),
    });
    assert.equal(adminLogin.status, 200);
    assert.equal(adminLogin.body.user?.role, 'admin');
    const adminToken = adminLogin.body.token;
    const authHeaders = { Authorization: `Bearer ${adminToken}` };

    // 5. Emit 3 balls sequentially and check seq = 1, 2, 3
    for (const expectedSeq of [1, 2, 3]) {
      const sim = await reqJson(`/api/matches/${TEMP_MATCH_ID}/simulate`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ action: 'ball' }),
      });
      assert.equal(sim.status, 200, `Expected simulate ball 200, got ${sim.status}`);
      assert.equal(sim.body.ball?.seq, expectedSeq, `Expected seq ${expectedSeq}`);
    }
    console.log('[verify:live] Admin emitted balls seq 1, 2, 3 OK');

    // 6. GET /api/matches/:id/balls?since=1 -> [2, 3]
    const sinceRes = await reqJson(`/api/matches/${TEMP_MATCH_ID}/balls?since=1`);
    assert.equal(sinceRes.status, 200);
    assert.deepEqual(
      sinceRes.body.balls.map((b) => b.seq),
      [2, 3],
      'Expected GET /balls?since=1 to return seq [2, 3]'
    );
    console.log('[verify:live] GET /api/matches/:id/balls?since=1 OK');

    // 7. WebSocket replay with since=1 -> immediate seq 2, 3
    wsClient = await openWsClient(TEMP_MATCH_ID, 1);
    const replayed = await wsClient.waitForCount(2);
    assert.deepEqual(
      replayed.map((m) => ({ type: m.type, seq: m.seq })),
      [
        { type: 'ball', seq: 2 },
        { type: 'ball', seq: 3 },
      ],
      'Expected WS replay of seq 2 and 3'
    );
    console.log('[verify:live] WebSocket replay (?since=1) OK -> seq [2, 3]');

    // 8. Live broadcast while WS stays open -> seq 4
    const liveEmit = await reqJson(`/api/matches/${TEMP_MATCH_ID}/simulate`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ action: 'ball' }),
    });
    assert.equal(liveEmit.status, 200);
    assert.equal(liveEmit.body.ball?.seq, 4);

    const withLive = await wsClient.waitForCount(3);
    assert.equal(withLive[2].type, 'ball');
    assert.equal(withLive[2].seq, 4);
    console.log('[verify:live] WebSocket live push OK -> seq 4');

    // 9. Start & stop simulator loop
    const startRes = await reqJson(`/api/matches/${TEMP_MATCH_ID}/simulate`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ action: 'start' }),
    });
    assert.equal(startRes.status, 200);
    assert.equal(startRes.body.running, true);

    const stopRes = await reqJson(`/api/matches/${TEMP_MATCH_ID}/simulate`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ action: 'stop' }),
    });
    assert.equal(stopRes.status, 200);
    assert.equal(stopRes.body.running, false);
    console.log('[verify:live] Simulator start/stop OK');

    console.log('[verify:live] All Phase 2 & 3 checks passed.');
  } finally {
    if (wsClient?.ws && wsClient.ws.readyState === WebSocket.OPEN) {
      wsClient.ws.close();
    }
    await Ball.deleteMany({ matchId: TEMP_MATCH_ID });
    await Match.deleteOne({ matchId: TEMP_MATCH_ID });
    await User.deleteMany({ email: { $in: [FAN_EMAIL, ADMIN_EMAIL] } });
    await mongoose.connection.close();
    console.log('[verify:live] Cleaned up temporary match, balls, and test users');
  }
}

main().catch((err) => {
  console.error('[verify:live] FAILED:', err.message);
  process.exit(1);
});
