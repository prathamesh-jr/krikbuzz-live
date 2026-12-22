import 'dotenv/config';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { connectDB } from '../src/config/db.js';
import Match from '../src/models/Match.js';
import User from '../src/models/User.js';
import Ball from '../src/models/Ball.js';
import Prediction from '../src/models/Prediction.js';

const PORT = Number(process.env.PORT) || 5000;
const BASE_URL = process.env.VERIFY_BASE_URL || `http://127.0.0.1:${PORT}`;
const TEST_EMAIL = `verify-${Date.now()}@krikbuzz.local`;
const TEST_PASSWORD = 'Password123!';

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

async function main() {
  console.log(`[verify] Testing server at ${BASE_URL}`);

  const health = await reqJson('/api/health');
  assert.equal(health.status, 200, 'Expected GET /api/health to return 200');
  assert.equal(health.body.status, 'ok');
  assert.equal(health.body.db, 'connected', 'Expected database to be connected');
  console.log('[verify] GET /api/health OK:', health.body);

  const signup = await reqJson('/api/auth/signup', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Phase1 Tester',
      email: TEST_EMAIL,
      password: TEST_PASSWORD,
    }),
  });
  assert.equal(signup.status, 201, `Expected signup 201, got ${signup.status}`);
  assert.ok(signup.body.token, 'Expected JWT token on signup');
  assert.equal(signup.body.user?.role, 'fan', 'Expected default role fan');
  console.log('[verify] POST /api/auth/signup OK');

  const duplicate = await reqJson('/api/auth/signup', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Phase1 Tester',
      email: TEST_EMAIL,
      password: TEST_PASSWORD,
    }),
  });
  assert.equal(duplicate.status, 409, 'Expected duplicate signup 409');
  console.log('[verify] Duplicate signup -> 409 OK');

  const login = await reqJson('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: TEST_EMAIL, password: TEST_PASSWORD }),
  });
  assert.equal(login.status, 200, 'Expected login 200');
  assert.ok(login.body.token, 'Expected JWT token on login');
  console.log('[verify] POST /api/auth/login OK');

  const badLogin = await reqJson('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: TEST_EMAIL, password: 'WrongPassword!' }),
  });
  assert.equal(badLogin.status, 401, 'Expected wrong password login 401');
  console.log('[verify] Wrong password login -> 401 OK');

  if (process.env.MONGO_URI) {
    await connectDB();
    try {
      const demo = await Match.findOne({ matchId: 'demo' }).lean();
      assert.ok(demo, "Expected seeded Match with matchId 'demo'");
      console.log("[verify] Seeded Match 'demo' exists:", demo.title);

      await Ball.syncIndexes();
      await Prediction.syncIndexes();

      const ballIndexes = await Ball.collection.indexes();
      assert.ok(
        ballIndexes.some(
          (i) => i.unique && i.key?.matchId === 1 && i.key?.seq === 1
        ),
        'Expected unique index { matchId: 1, seq: 1 } on Ball'
      );

      const predIndexes = await Prediction.collection.indexes();
      assert.ok(
        predIndexes.some(
          (i) =>
            i.unique &&
            i.key?.matchId === 1 &&
            i.key?.userId === 1 &&
            i.key?.innings === 1 &&
            i.key?.over === 1
        ),
        'Expected unique index { matchId: 1, userId: 1, innings: 1, over: 1 } on Prediction'
      );
      console.log('[verify] Unique indexes on Ball and Prediction verified');

      await User.deleteOne({ email: TEST_EMAIL });
      console.log('[verify] Cleaned up temporary test user');
    } finally {
      await mongoose.connection.close();
    }
  }

  console.log('[verify] All checks passed.');
}

main().catch((err) => {
  console.error('[verify] FAILED:', err.message);
  process.exit(1);
});
