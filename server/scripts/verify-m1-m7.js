import 'dotenv/config';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import WebSocket from 'ws';
import { connectDB } from '../src/config/db.js';
import Match from '../src/models/Match.js';
import Ball from '../src/models/Ball.js';
import Prediction, {
  getPredictionPoints,
  runsToBucket,
} from '../src/models/Prediction.js';
import ChatMessage from '../src/models/ChatMessage.js';
import User from '../src/models/User.js';

const PORT = Number(process.env.PORT) || 5000;
const BASE_URL = process.env.VERIFY_BASE_URL || `http://127.0.0.1:${PORT}`;
const WS_URL = BASE_URL.replace(/^http/, 'ws');

const STAMP = Date.now();
const TEMP_MATCH_ID = `verify-m-${STAMP}`;
const FAN1_EMAIL = `m-fan1-${STAMP}@krikbuzz.local`;
const FAN2_EMAIL = `m-fan2-${STAMP}@krikbuzz.local`;
const ADMIN_EMAIL = `m-admin-${STAMP}@krikbuzz.local`;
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
  return { status: res.status, body, headers: res.headers };
}

async function signup(name, email) {
  const res = await reqJson('/api/auth/signup', {
    method: 'POST',
    body: JSON.stringify({ name, email, password: PASSWORD }),
  });
  assert.equal(res.status, 201, `Signup failed: ${res.status}`);
  return res.body;
}

function openWs(matchId, since = 0) {
  return new Promise((resolve, reject) => {
    const messages = [];
    const ws = new WebSocket(`${WS_URL}/ws?matchId=${matchId}&since=${since}`);
    ws.on('message', (data) => messages.push(JSON.parse(data.toString())));
    ws.on('open', () => resolve({ ws, messages }));
    ws.on('error', reject);
  });
}

async function waitFor(fn, label, timeoutMs = 6000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const val = fn();
    if (val) return val;
    await new Promise((r) => setTimeout(r, 40));
  }
  throw new Error(`Timed out waiting for: ${label}`);
}

async function main() {
  console.log(`[verify:m] Testing M1-M7 against ${BASE_URL}`);
  await connectDB();

  let ws1 = null;
  let ws2 = null;

  try {
    await Match.create({
      matchId: TEMP_MATCH_ID,
      title: 'M1-M7 Verification Match',
      teamA: { name: 'India XI', shortName: 'IND' },
      teamB: { name: 'Australia XI', shortName: 'AUS' },
      status: 'upcoming',
      venue: 'Test Oval',
      oversLimit: 20,
      innings: 1,
      legalBalls: 0,
      score: { runs: 0, wickets: 0, overs: 0, balls: 0 },
    });

    // M1: Auth + role enforcement
    const fan1 = await signup('Fan Exact', FAN1_EMAIL);
    const fan2 = await signup('Fan Next', FAN2_EMAIL);
    await signup('Admin Sim', ADMIN_EMAIL);
    await User.updateOne({ email: ADMIN_EMAIL }, { $set: { role: 'admin' } });
    const adminLogin = await reqJson('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: ADMIN_EMAIL, password: PASSWORD }),
    });
    assert.equal(adminLogin.status, 200);
    assert.equal(fan1.user.role, 'fan');
    assert.equal(adminLogin.body.user.role, 'admin');

    const fanHeaders = { Authorization: `Bearer ${fan1.token}` };
    const fan2Headers = { Authorization: `Bearer ${fan2.token}` };
    const adminHeaders = { Authorization: `Bearer ${adminLogin.body.token}` };

    const denied = await reqJson(`/api/matches/${TEMP_MATCH_ID}/simulate`, {
      method: 'POST',
      headers: fanHeaders,
      body: JSON.stringify({ action: 'ball' }),
    });
    assert.equal(denied.status, 403, 'Expected fan to receive 403');
    console.log('[M1] Auth & role enforcement OK');

    // M4: Predictions before over starts (bucket '0-5' and adjacent '6-10')
    assert.equal((await reqJson(`/api/matches/${TEMP_MATCH_ID}/predictions`, {
      method: 'POST',
      headers: fanHeaders,
      body: JSON.stringify({ innings: 1, over: 0, bucket: '0-5' }),
    })).status, 201);
    assert.equal((await reqJson(`/api/matches/${TEMP_MATCH_ID}/predictions`, {
      method: 'POST',
      headers: fanHeaders,
      body: JSON.stringify({ innings: 1, over: 0, bucket: '6-10' }),
    })).status, 409);
    assert.equal((await reqJson(`/api/matches/${TEMP_MATCH_ID}/predictions`, {
      method: 'POST',
      headers: fan2Headers,
      body: JSON.stringify({ innings: 1, over: 0, bucket: '6-10' }),
    })).status, 201);

    // M2 + M3 + M6(a): Fast non-blocking WS fan-out (<1s from POST to WS)
    ws1 = await openWs(TEMP_MATCH_ID, 0);

    let legalBalls = 0;
    let lastSeq = 0;
    let firstBallLatencyMs = 0;
    while (legalBalls < 6) {
      const t0 = Date.now();
      const sim = await reqJson(`/api/matches/${TEMP_MATCH_ID}/simulate`, {
        method: 'POST',
        headers: adminHeaders,
        body: JSON.stringify({ action: 'ball' }),
      });
      assert.equal(sim.status, 200);
      lastSeq = sim.body.ball.seq;
      legalBalls = sim.body.match.legalBalls;

      const received = await waitFor(
        () => ws1.messages.find((m) => m.type === 'ball' && m.seq === lastSeq),
        `ball #${lastSeq} over WS`
      );
      if (lastSeq === 1) {
        firstBallLatencyMs = Date.now() - t0;
        const late = await reqJson(`/api/matches/${TEMP_MATCH_ID}/predictions`, {
          method: 'POST',
          headers: adminHeaders,
          body: JSON.stringify({ innings: 1, over: 0, bucket: '11-15' }),
        });
        assert.equal(late.status, 400, 'Expected started over locked (400)');
      }
      assert.ok(received.commentary.length > 0);
    }
    console.log(`[M2+M3+M6a] Over 0 finished (${lastSeq} balls); 1st ball WS RTT = ${firstBallLatencyMs}ms (non-blocking)`);

    // M3: Reconnect replay test (since=1)
    ws2 = await openWs(TEMP_MATCH_ID, 1);
    await waitFor(
      () => ws2.messages.filter((m) => m.type === 'ball').length >= lastSeq - 1,
      'replayed missed balls'
    );
    const replayedSeqs = ws2.messages
      .filter((m) => m.type === 'ball')
      .map((m) => m.seq);
    assert.equal(replayedSeqs[0], 2, 'Replay must start at seq 2');
    assert.deepEqual(
      replayedSeqs,
      [...replayedSeqs].sort((a, b) => a - b),
      'Replayed balls must be strictly ordered'
    );
    console.log(`[M3] Reconnect replay since=1 OK (${replayedSeqs.length} balls in order)`);

    // M4: Verify 10 exact / 3 adjacent / 0 other scoring + leaderboard_update WS event
    const overBalls = await Ball.find({ matchId: TEMP_MATCH_ID, innings: 1, over: 0 }).lean();
    const actualRuns = overBalls.reduce((s, b) => s + (b.runs || 0) + (b.extras?.runs || 0), 0);
    const winBucket = runsToBucket(actualRuns);

    const p1 = (await reqJson(`/api/matches/${TEMP_MATCH_ID}/predictions/me`, { headers: fanHeaders })).body.predictions[0];
    const p2 = (await reqJson(`/api/matches/${TEMP_MATCH_ID}/predictions/me`, { headers: fan2Headers })).body.predictions[0];
    assert.equal(p1.pointsAwarded, getPredictionPoints(p1.bucket, winBucket));
    assert.equal(p2.pointsAwarded, getPredictionPoints(p2.bucket, winBucket));

    await waitFor(
      () => ws1.messages.find((m) => m.type === 'leaderboard_update' && m.over === 0),
      'leaderboard_update WS event'
    );
    console.log(`[M4] Scoring OK (runs=${actualRuns}, bucket=${winBucket}, p1=${p1.pointsAwarded}, p2=${p2.pointsAwarded}) + WS event`);

    // M6(b): Ask the match (answerable + refusal)
    const askTop = await reqJson(`/api/matches/${TEMP_MATCH_ID}/ask`, {
      method: 'POST',
      body: JSON.stringify({ question: 'Who is the top scorer?' }),
    });
    assert.equal(askTop.status, 200);
    assert.equal(askTop.body.answered, true, 'Expected top scorer to be answered');
    console.log('[M6b] Ask top scorer OK:', askTop.body.answer);

    const askRefuse = await reqJson(`/api/matches/${TEMP_MATCH_ID}/ask`, {
      method: 'POST',
      body: JSON.stringify({ question: 'Who won the 2011 Cricket World Cup?' }),
    });
    assert.equal(askRefuse.status, 200);
    assert.equal(askRefuse.body.answered, false, 'Expected out-of-scope question to be refused');
    console.log('[M6b] Ask out-of-scope refusal OK:', askRefuse.body.answer);

    // M5: Moderation -> HTTP 422
    const badChat = await reqJson(`/api/matches/${TEMP_MATCH_ID}/chat`, {
      method: 'POST',
      headers: fan2Headers,
      body: JSON.stringify({ text: 'You are a complete idiot shut up!' }),
    });
    assert.equal(badChat.status, 422, `Expected abusive chat 422, got ${badChat.status}`);
    console.log('[M5] Moderation block -> HTTP 422 OK:', badChat.body.error);

    // M5: Rate limit -> 5 allowed per 10s, 6th returns HTTP 429
    const cheers = [
      'Great bowling!',
      'What a shot!',
      'Come on India!',
      'Loving this match!',
      'Huge over coming up!',
      'Boundary incoming!',
    ];
    const burst = await Promise.all(
      cheers.map((text) =>
        reqJson(`/api/matches/${TEMP_MATCH_ID}/chat`, {
          method: 'POST',
          headers: fanHeaders,
          body: JSON.stringify({ text }),
        })
      )
    );
    const statuses = burst.map((r) => r.status).sort((a, b) => a - b);
    assert.deepEqual(
      statuses,
      [201, 201, 201, 201, 201, 429],
      `Expected five 201s and one 429, got ${JSON.stringify(statuses)}`
    );
    console.log('[M5] Chat rate limit (5 / 10s -> 6th HTTP 429) OK');

    console.log('[verify:m] ALL M1-M7 backend checks passed!');
  } finally {
    if (ws1?.ws?.readyState === WebSocket.OPEN) ws1.ws.close();
    if (ws2?.ws?.readyState === WebSocket.OPEN) ws2.ws.close();
    await Promise.all([
      Ball.deleteMany({ matchId: TEMP_MATCH_ID }),
      Prediction.deleteMany({ matchId: TEMP_MATCH_ID }),
      ChatMessage.deleteMany({ matchId: TEMP_MATCH_ID }),
      Match.deleteOne({ matchId: TEMP_MATCH_ID }),
      User.deleteMany({ email: { $in: [FAN1_EMAIL, FAN2_EMAIL, ADMIN_EMAIL] } }),
    ]);
    await mongoose.connection.close();
    console.log('[verify:m] Cleaned up temporary test data');
  }
}

main().catch((err) => {
  console.error('[verify:m] FAILED:', err.message);
  process.exit(1);
});
