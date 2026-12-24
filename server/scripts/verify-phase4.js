import 'dotenv/config';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import WebSocket from 'ws';
import { connectDB } from '../src/config/db.js';
import Match from '../src/models/Match.js';
import Ball from '../src/models/Ball.js';
import Prediction, { runsToBucket } from '../src/models/Prediction.js';
import ChatMessage from '../src/models/ChatMessage.js';
import User from '../src/models/User.js';

const PORT = Number(process.env.PORT) || 5000;
const BASE_URL = process.env.VERIFY_BASE_URL || `http://127.0.0.1:${PORT}`;
const WS_URL = BASE_URL.replace(/^http/, 'ws');

const STAMP = Date.now();
const TEMP_MATCH_ID = `verify-p4-${STAMP}`;
const FAN1_EMAIL = `p4-fan1-${STAMP}@krikbuzz.local`;
const FAN2_EMAIL = `p4-fan2-${STAMP}@krikbuzz.local`;
const ADMIN_EMAIL = `p4-admin-${STAMP}@krikbuzz.local`;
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

function openWsClient(matchId) {
  return new Promise((resolve, reject) => {
    const messages = [];
    const ws = new WebSocket(`${WS_URL}/ws?matchId=${matchId}&since=0`);

    ws.on('message', (data) => {
      messages.push(JSON.parse(data.toString()));
    });

    ws.on('open', () => {
      resolve({
        ws,
        messages,
        waitForPredicate(predicate, label, timeoutMs = 8000) {
          const existing = messages.find(predicate);
          if (existing) return Promise.resolve(existing);

          return new Promise((res, rej) => {
            const started = Date.now();
            const timer = setInterval(() => {
              const match = messages.find(predicate);
              if (match) {
                clearInterval(timer);
                res(match);
              } else if (Date.now() - started >= timeoutMs) {
                clearInterval(timer);
                rej(new Error(`Timed out waiting for WS message: ${label}`));
              }
            }, 50);
          });
        },
      });
    });

    ws.on('error', reject);
  });
}

async function signup(name, email) {
  const res = await reqJson('/api/auth/signup', {
    method: 'POST',
    body: JSON.stringify({ name, email, password: PASSWORD }),
  });
  assert.equal(res.status, 201, `Signup failed for ${email}: ${res.status}`);
  return res.body;
}

async function main() {
  console.log(`[verify:phase4] Connecting to ${BASE_URL}`);
  await connectDB();

  let wsClient = null;
  try {
    await Match.create({
      matchId: TEMP_MATCH_ID,
      title: 'Phase 4 Verification T20',
      teamA: { name: 'India XI', shortName: 'IND' },
      teamB: { name: 'Australia XI', shortName: 'AUS' },
      status: 'upcoming',
      venue: 'Test Ground',
      oversLimit: 20,
      innings: 1,
      legalBalls: 0,
      score: { runs: 0, wickets: 0, overs: 0, balls: 0 },
    });

    const fan1 = await signup('Virat Fan', FAN1_EMAIL);
    const fan2 = await signup('Bumrah Fan', FAN2_EMAIL);
    await signup('Phase4 Admin', ADMIN_EMAIL);
    await User.updateOne({ email: ADMIN_EMAIL }, { $set: { role: 'admin' } });

    const adminLogin = await reqJson('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: ADMIN_EMAIL, password: PASSWORD }),
    });
    assert.equal(adminLogin.status, 200);

    const fan1Headers = { Authorization: `Bearer ${fan1.token}` };
    const fan2Headers = { Authorization: `Bearer ${fan2.token}` };
    const adminHeaders = { Authorization: `Bearer ${adminLogin.body.token}` };

    // 1. Prediction auth & creation
    const unauthPred = await reqJson(`/api/matches/${TEMP_MATCH_ID}/predictions`, {
      method: 'POST',
      body: JSON.stringify({ innings: 1, over: 0, bucket: '6-10' }),
    });
    assert.equal(unauthPred.status, 401, 'Expected 401 for unauthenticated prediction');

    const pred1 = await reqJson(`/api/matches/${TEMP_MATCH_ID}/predictions`, {
      method: 'POST',
      headers: fan1Headers,
      body: JSON.stringify({ innings: 1, over: 0, bucket: '6-10' }),
    });
    assert.equal(pred1.status, 201, `Expected 201 prediction, got ${pred1.status}`);
    assert.equal(pred1.body.prediction.bucket, '6-10');
    assert.equal(pred1.body.prediction.scored, false);

    // 2. Duplicate prediction -> 409
    const dupPred = await reqJson(`/api/matches/${TEMP_MATCH_ID}/predictions`, {
      method: 'POST',
      headers: fan1Headers,
      body: JSON.stringify({ innings: 1, over: 0, bucket: '0-5' }),
    });
    assert.equal(dupPred.status, 409, `Expected 409 duplicate prediction, got ${dupPred.status}`);
    console.log('[verify:phase4] Prediction create (201) & duplicate block (409) OK');

    const pred2 = await reqJson(`/api/matches/${TEMP_MATCH_ID}/predictions`, {
      method: 'POST',
      headers: fan2Headers,
      body: JSON.stringify({ innings: 1, over: 0, bucket: '0-5' }),
    });
    assert.equal(pred2.status, 201);

    // 3. GET /predictions/me
    const myPreds = await reqJson(`/api/matches/${TEMP_MATCH_ID}/predictions/me`, {
      headers: fan1Headers,
    });
    assert.equal(myPreds.status, 200);
    assert.equal(myPreds.body.predictions.length, 1);
    assert.equal(myPreds.body.predictions[0].bucket, '6-10');
    console.log('[verify:phase4] GET /predictions/me OK');

    // 4. Open WS and emit balls until over 0 finishes (6 legal balls)
    wsClient = await openWsClient(TEMP_MATCH_ID);

    let legalBalls = 0;
    let guard = 0;
    let overStartedChecked = false;
    let lastBall = null;

    while (legalBalls < 6 && guard < 25) {
      guard += 1;
      const sim = await reqJson(`/api/matches/${TEMP_MATCH_ID}/simulate`, {
        method: 'POST',
        headers: adminHeaders,
        body: JSON.stringify({ action: 'ball' }),
      });
      assert.equal(sim.status, 200, `Expected simulate 200, got ${sim.status}`);
      lastBall = sim.body.ball;
      assert.ok(lastBall.commentary && lastBall.commentary.length > 0, 'Expected ball commentary');
      legalBalls = sim.body.match.legalBalls;

      if (!overStartedChecked) {
        overStartedChecked = true;
        const latePred = await reqJson(`/api/matches/${TEMP_MATCH_ID}/predictions`, {
          method: 'POST',
          headers: adminHeaders,
          body: JSON.stringify({ innings: 1, over: 0, bucket: '11-15' }),
        });
        assert.equal(latePred.status, 400, 'Expected 400 predicting started over');
        console.log('[verify:phase4] Started-over prediction rejected (400) OK');
      }
    }

    assert.equal(legalBalls, 6, 'Expected over 0 to complete after 6 legal balls');
    console.log(`[verify:phase4] Over 0 completed in ${guard} deliveries (sample commentary: "${lastBall.commentary}")`);

    // 5. Verify auto-scoring
    const overBalls = await Ball.find({ matchId: TEMP_MATCH_ID, innings: 1, over: 0 }).lean();
    const expectedRuns = overBalls.reduce(
      (sum, b) => sum + (b.runs || 0) + (b.extras?.runs || 0),
      0
    );
    const winningBucket = runsToBucket(expectedRuns);

    const fan1After = await reqJson(`/api/matches/${TEMP_MATCH_ID}/predictions/me`, {
      headers: fan1Headers,
    });
    const fan2After = await reqJson(`/api/matches/${TEMP_MATCH_ID}/predictions/me`, {
      headers: fan2Headers,
    });

    const p1 = fan1After.body.predictions[0];
    const p2 = fan2After.body.predictions[0];
    assert.equal(p1.scored, true);
    assert.equal(p2.scored, true);
    assert.equal(p1.actualRuns, expectedRuns);
    assert.equal(p1.pointsAwarded, p1.bucket === winningBucket ? 10 : 0);
    assert.equal(p2.pointsAwarded, p2.bucket === winningBucket ? 10 : 0);
    console.log(
      `[verify:phase4] Auto-scoring OK (runs=${expectedRuns}, winningBucket=${winningBucket}, p1=${p1.pointsAwarded}, p2=${p2.pointsAwarded})`
    );

    // 6. Leaderboard sorted descending
    const lb = await reqJson(`/api/matches/${TEMP_MATCH_ID}/leaderboard`);
    assert.equal(lb.status, 200);
    assert.equal(lb.body.leaderboard.length, 2);
    assert.ok(
      lb.body.leaderboard[0].totalPoints >= lb.body.leaderboard[1].totalPoints,
      'Expected leaderboard sorted descending'
    );
    assert.ok(lb.body.leaderboard[0].name, 'Expected user name in leaderboard');
    assert.equal(lb.body.leaderboard[0].passwordHash, undefined);
    console.log('[verify:phase4] GET /leaderboard OK:', lb.body.leaderboard);

    // 7. Chat moderation: allowed message -> 201 + WS broadcast + GET /chat
    const chatText = 'What a cracking start to the match! Go India!';
    const okChat = await reqJson(`/api/matches/${TEMP_MATCH_ID}/chat`, {
      method: 'POST',
      headers: fan1Headers,
      body: JSON.stringify({ text: chatText }),
    });
    assert.equal(okChat.status, 201, `Expected allowed chat 201, got ${okChat.status}`);
    assert.equal(okChat.body.message.text, chatText);

    const wsChat = await wsClient.waitForPredicate(
      (m) => m.type === 'chat' && m.text === chatText,
      'chat broadcast'
    );
    assert.equal(wsChat.username, 'Virat Fan');
    console.log('[verify:phase4] Chat POST (201) & WS broadcast OK');

    const chatHistory = await reqJson(`/api/matches/${TEMP_MATCH_ID}/chat`);
    assert.equal(chatHistory.status, 200);
    assert.ok(chatHistory.body.messages.some((m) => m.text === chatText));
    console.log('[verify:phase4] GET /chat OK');

    // 8. Chat moderation: abusive message -> 400
    const badChat = await reqJson(`/api/matches/${TEMP_MATCH_ID}/chat`, {
      method: 'POST',
      headers: fan2Headers,
      body: JSON.stringify({ text: 'You are a complete idiot shut up!' }),
    });
    assert.equal(badChat.status, 400, `Expected abusive chat 400, got ${badChat.status}`);
    console.log('[verify:phase4] Chat moderation block (400) OK:', badChat.body.error);

    console.log('[verify:phase4] All Phase 4 checks passed.');
  } finally {
    if (wsClient?.ws && wsClient.ws.readyState === WebSocket.OPEN) {
      wsClient.ws.close();
    }
    await Promise.all([
      Ball.deleteMany({ matchId: TEMP_MATCH_ID }),
      Prediction.deleteMany({ matchId: TEMP_MATCH_ID }),
      ChatMessage.deleteMany({ matchId: TEMP_MATCH_ID }),
      Match.deleteOne({ matchId: TEMP_MATCH_ID }),
      User.deleteMany({ email: { $in: [FAN1_EMAIL, FAN2_EMAIL, ADMIN_EMAIL] } }),
    ]);
    await mongoose.connection.close();
    console.log('[verify:phase4] Cleaned up temporary Phase 4 test data');
  }
}

main().catch((err) => {
  console.error('[verify:phase4] FAILED:', err.message);
  process.exit(1);
});
