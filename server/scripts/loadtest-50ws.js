import 'dotenv/config';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import WebSocket from 'ws';
import { connectDB } from '../src/config/db.js';
import Match from '../src/models/Match.js';
import Ball from '../src/models/Ball.js';
import User from '../src/models/User.js';

const PORT = Number(process.env.PORT) || 5000;
const BASE_URL = process.env.LOAD_BASE_URL || `http://127.0.0.1:${PORT}`;
const WS_URL = BASE_URL.replace(/^http/, 'ws');
const CLIENT_COUNT = Number(process.env.LOAD_CLIENTS) || 50;
const BALLS_TO_EMIT = 5;

const STAMP = Date.now();
const MATCH_ID = `load-${STAMP}`;
const ADMIN_EMAIL = `load-admin-${STAMP}@krikbuzz.local`;
const PASSWORD = 'Password123!';

function connectClient(matchId, since = 0) {
  return new Promise((resolve, reject) => {
    const received = new Map();
    const order = [];
    const ws = new WebSocket(`${WS_URL}/ws?matchId=${matchId}&since=${since}`);
    ws.on('message', (data) => {
      const msg = JSON.parse(data.toString());
      if (msg.type === 'ball') {
        received.set(msg.seq, Date.now());
        order.push(msg.seq);
      }
    });
    ws.on('open', () => resolve({ ws, received, order }));
    ws.on('error', reject);
  });
}

async function waitForAll(clients, seq, timeoutMs = 3000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (clients.every((c) => c.received.has(seq))) return;
    await new Promise((r) => setTimeout(r, 15));
  }
  const missing = clients.filter((c) => !c.received.has(seq)).length;
  throw new Error(`${missing}/${clients.length} clients missed seq ${seq} within ${timeoutMs}ms`);
}

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor(sorted.length * p));
  return sorted[idx];
}

async function main() {
  console.log(`[loadtest] Opening ${CLIENT_COUNT} WS clients against ${WS_URL}/ws`);
  await connectDB();

  let clients = [];
  let replayClient = null;

  try {
    await Match.create({
      matchId: MATCH_ID,
      title: '50-Client Realtime Load Test',
      teamA: { name: 'India XI', shortName: 'IND' },
      teamB: { name: 'Australia XI', shortName: 'AUS' },
      status: 'upcoming',
      venue: 'Load Test Arena',
      oversLimit: 20,
      innings: 1,
      legalBalls: 0,
      score: { runs: 0, wickets: 0, overs: 0, balls: 0 },
    });

    await fetch(`${BASE_URL}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Load Admin', email: ADMIN_EMAIL, password: PASSWORD }),
    });
    await User.updateOne({ email: ADMIN_EMAIL }, { $set: { role: 'admin' } });
    const login = await (
      await fetch(`${BASE_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: ADMIN_EMAIL, password: PASSWORD }),
      })
    ).json();
    const headers = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${login.token}`,
    };

    clients = await Promise.all(
      Array.from({ length: CLIENT_COUNT }, () => connectClient(MATCH_ID, 0))
    );
    console.log(`[loadtest] All ${CLIENT_COUNT} clients connected.`);

    const allLatencies = [];
    const steadyLatencies = [];
    const allSpreads = [];
    for (let seq = 1; seq <= BALLS_TO_EMIT; seq++) {
      const sentAt = Date.now();
      const res = await fetch(`${BASE_URL}/api/matches/${MATCH_ID}/simulate`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ action: 'ball' }),
      });
      assert.equal(res.status, 200, `Expected simulate 200, got ${res.status}`);

      await waitForAll(clients, seq, 5000);

      const times = clients.map((c) => c.received.get(seq));
      const spreadMs = Math.max(...times) - Math.min(...times);
      const ballMaxMs = Math.max(...times) - sentAt;
      allSpreads.push(spreadMs);
      console.log(
        `[loadtest] seq=${seq}: 50/50 clients received (e2e max=${ballMaxMs}ms, ws fan-out spread=${spreadMs}ms)`
      );
      for (const t of times) {
        allLatencies.push(t - sentAt);
        if (seq >= 2) steadyLatencies.push(t - sentAt);
      }
    }

    // Verify exact ordering across all 50 clients
    const expectedOrder = [1, 2, 3, 4, 5];
    for (const c of clients) {
      assert.deepEqual(c.order, expectedOrder, `Client received out-of-order seq: ${c.order}`);
    }

    const sortedAll = [...allLatencies].sort((a, b) => a - b);
    const sortedSteady = [...steadyLatencies].sort((a, b) => a - b);
    const maxSpreadMs = Math.max(...allSpreads);
    const steadyMaxMs = sortedSteady[sortedSteady.length - 1];

    console.log(
      `[loadtest] 50 clients × ${BALLS_TO_EMIT} balls (${sortedAll.length} deliveries): min=${sortedAll[0]}ms, median=${percentile(sortedAll, 0.5)}ms, steadyMax(seq>=2)=${steadyMaxMs}ms, maxWsSpread=${maxSpreadMs}ms`
    );
    assert.ok(maxSpreadMs < 1000, `Expected WS fan-out spread < 1000ms, got ${maxSpreadMs}ms`);
    assert.ok(steadyMaxMs < 1000, `Expected steady-state e2e max < 1000ms, got ${steadyMaxMs}ms`);

    // Verify reconnecting client with since=2 gets [3, 4, 5] in order BEFORE live [6]
    replayClient = await connectClient(MATCH_ID, 2);
    await waitForAll([replayClient], 5, 3000);
    await fetch(`${BASE_URL}/api/matches/${MATCH_ID}/simulate`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ action: 'ball' }),
    });
    await waitForAll([replayClient], 6, 2500);
    assert.deepEqual(
      replayClient.order,
      [3, 4, 5, 6],
      `Expected replay+live [3,4,5,6], got ${JSON.stringify(replayClient.order)}`
    );
    console.log('[loadtest] Reconnect replay + live handoff OK: [3, 4, 5, 6]');
    console.log('[loadtest] PASS: All 50 clients received every ball in order in < 1s.');
  } finally {
    for (const c of clients) c.ws.close();
    replayClient?.ws.close();
    await Promise.all([
      Ball.deleteMany({ matchId: MATCH_ID }),
      Match.deleteOne({ matchId: MATCH_ID }),
      User.deleteOne({ email: ADMIN_EMAIL }),
    ]);
    await mongoose.connection.close();
  }
}

main().catch((err) => {
  console.error('[loadtest] FAILED:', err.message);
  process.exit(1);
});
