import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import jwt from 'jsonwebtoken';
import {
  PREDICTION_BUCKETS,
  getAdjacentBuckets,
  getPredictionPoints,
  runsToBucket,
} from '../src/models/Prediction.js';
import {
  buildInningsSummaryFacts,
  buildMatchFacts,
  fallbackAnswerFromFacts,
  fallbackInningsSummary,
} from '../src/services/matchStats.js';
import { authenticate, requireRole } from '../src/middleware/auth.js';
import { createApp } from '../src/app.js';

test('Prediction buckets match contract (0-5, 6-10, 11+)', () => {
  assert.deepEqual(PREDICTION_BUCKETS, ['0-5', '6-10', '11+']);
  assert.equal(runsToBucket(0), '0-5');
  assert.equal(runsToBucket(5), '0-5');
  assert.equal(runsToBucket(6), '6-10');
  assert.equal(runsToBucket(10), '6-10');
  assert.equal(runsToBucket(11), '11+');
  assert.equal(runsToBucket(36), '11+');
});

test('Prediction scoring awards 10 exact, 3 adjacent, 0 otherwise', () => {
  assert.equal(getPredictionPoints('0-5', '0-5'), 10);
  assert.equal(getPredictionPoints('6-10', '6-10'), 10);
  assert.equal(getPredictionPoints('11+', '11+'), 10);

  assert.equal(getPredictionPoints('0-5', '6-10'), 3);
  assert.equal(getPredictionPoints('6-10', '0-5'), 3);
  assert.equal(getPredictionPoints('6-10', '11+'), 3);
  assert.equal(getPredictionPoints('11+', '6-10'), 3);

  assert.equal(getPredictionPoints('0-5', '11+'), 0);
  assert.equal(getPredictionPoints('11+', '0-5'), 0);

  assert.deepEqual(getAdjacentBuckets('0-5'), ['6-10']);
  assert.deepEqual(getAdjacentBuckets('6-10'), ['0-5', '11+']);
  assert.deepEqual(getAdjacentBuckets('11+'), ['6-10']);
});

test('Match stats & Ask-the-match fallback are strictly grounded and refuse out-of-scope', () => {
  const match = {
    matchId: 'unit-1',
    title: 'Unit T20',
    teamA: { name: 'India XI', shortName: 'IND' },
    teamB: { name: 'Australia XI', shortName: 'AUS' },
    status: 'live',
    innings: 1,
    oversLimit: 20,
    legalBalls: 4,
    score: { runs: 13, wickets: 1, overs: 0, balls: 4 },
  };
  const balls = [
    { seq: 1, innings: 1, over: 0, ballInOver: 1, batter: 'V. Kohli', bowler: 'M. Starc', runs: 4, extras: { type: 'none', runs: 0 }, isWicket: false },
    { seq: 2, innings: 1, over: 0, ballInOver: 2, batter: 'V. Kohli', bowler: 'M. Starc', runs: 6, extras: { type: 'none', runs: 0 }, isWicket: false },
    { seq: 3, innings: 1, over: 0, ballInOver: 3, batter: 'V. Kohli', bowler: 'M. Starc', runs: 0, extras: { type: 'wide', runs: 1 }, isWicket: false },
    { seq: 4, innings: 1, over: 0, ballInOver: 3, batter: 'V. Kohli', bowler: 'M. Starc', runs: 0, extras: { type: 'none', runs: 0 }, isWicket: true, wicketType: 'bowled' },
    { seq: 5, innings: 1, over: 0, ballInOver: 4, batter: 'S. Yadav', bowler: 'M. Starc', runs: 2, extras: { type: 'none', runs: 0 }, isWicket: false },
  ];

  const facts = buildMatchFacts(match, balls);
  assert.equal(facts.topScorer.name, 'V. Kohli');
  assert.equal(facts.topScorer.runs, 10);
  assert.equal(facts.topScorer.ballsFaced, 3); // wide does not count as ball faced
  assert.equal(facts.topWicketTaker.name, 'M. Starc');
  assert.equal(facts.topWicketTaker.wickets, 1);
  assert.equal(facts.totals.fours, 1);
  assert.equal(facts.totals.sixes, 1);
  assert.equal(facts.totals.wides, 1);

  const topAns = fallbackAnswerFromFacts('Who is the top scorer?', facts);
  assert.equal(topAns.answered, true);
  assert.match(topAns.answer, /V\. Kohli/);
  assert.match(topAns.answer, /10 runs/);

  const refuse = fallbackAnswerFromFacts('Who won the 2011 World Cup?', facts);
  assert.equal(refuse.answered, false);

  const innFacts = buildInningsSummaryFacts(match, balls, 1);
  const summary = fallbackInningsSummary(innFacts);
  assert.equal(summary.highlights.length, 3);
  assert.equal(innFacts.runs, 13);
});

test('Round isolation prevents mixing previous loop balls into T20 innings summaries', () => {
  const match = {
    matchId: 'demo',
    title: 'Demo T20 Clash',
    teamA: { name: 'India XI', shortName: 'IND' },
    teamB: { name: 'Australia XI', shortName: 'AUS' },
    status: 'live',
    round: 2,
    innings: 1,
    oversLimit: 20,
    legalBalls: 120,
    score: { runs: 180, wickets: 7, overs: 20, balls: 0 },
  };
  const currentRoundBalls = Array.from({ length: 120 }, (_, i) => ({
    seq: 241 + i,
    round: 2,
    innings: 1,
    over: Math.floor(i / 6),
    ballInOver: (i % 6) + 1,
    batter: 'V. Kohli',
    bowler: 'M. Starc',
    runs: i % 2 === 0 ? 1 : 2,
    extras: { type: 'none', runs: 0 },
    isWicket: i % 20 === 0,
  }));

  const innFacts = buildInningsSummaryFacts(match, currentRoundBalls, 1);
  assert.equal(innFacts.overs, '20.0');
  assert.ok(innFacts.wickets <= 10, `Expected <= 10 wickets, got ${innFacts.wickets}`);
});

test('Health endpoint and JWT / requireRole middleware enforce contract', async () => {
  process.env.JWT_SECRET = 'unit-test-secret';

  const root = express();
  root.get('/api/_unit/admin', authenticate, requireRole('admin'), (req, res) => {
    res.json({ ok: true, role: req.user.role });
  });
  root.use(createApp());

  const server = http.createServer(root);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    const healthRes = await fetch(`${base}/api/health`);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.status, 'ok');

    const unauth = await fetch(`${base}/api/_unit/admin`);
    assert.equal(unauth.status, 401);

    const fanToken = jwt.sign(
      { sub: 'u1', name: 'Fan', email: 'fan@x.com', role: 'fan' },
      process.env.JWT_SECRET
    );
    const fanRes = await fetch(`${base}/api/_unit/admin`, {
      headers: { Authorization: `Bearer ${fanToken}` },
    });
    assert.equal(fanRes.status, 403);

    const adminToken = jwt.sign(
      { sub: 'u2', name: 'Admin', email: 'admin@x.com', role: 'admin' },
      process.env.JWT_SECRET
    );
    const adminRes = await fetch(`${base}/api/_unit/admin`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(adminRes.status, 200);
    assert.equal((await adminRes.json()).role, 'admin');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
