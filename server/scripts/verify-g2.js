import 'dotenv/config';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import WebSocket from 'ws';
import { connectDB } from '../src/config/db.js';
import Match from '../src/models/Match.js';
import Ball from '../src/models/Ball.js';
import User from '../src/models/User.js';

const PORT = Number(process.env.PORT) || 5056;
const base = `http://127.0.0.1:${PORT}`;
const stamp = Date.now();
const id = `verify-g2-${stamp}`;
const email = `g2-admin-${stamp}@krikbuzz.local`;

await connectDB();
let ws = null;
try {
  await Match.create({
    matchId: id,
    title: 'G2 Test 1-Over',
    teamA: { name: 'India XI', shortName: 'IND' },
    teamB: { name: 'Australia XI', shortName: 'AUS' },
    status: 'upcoming',
    venue: 'Test Ground',
    oversLimit: 1,
    innings: 1,
    legalBalls: 0,
    score: { runs: 0, wickets: 0, overs: 0, balls: 0 },
  });

  await fetch(`${base}/api/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'G2 Admin', email, password: 'Password123!' }),
  });
  await User.updateOne({ email }, { $set: { role: 'admin' } });

  const login = await (
    await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password: 'Password123!' }),
    })
  ).json();

  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${login.token}`,
  };

  const events = [];
  ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws?matchId=${id}&since=0`);
  await new Promise((r) => ws.on('open', r));
  ws.on('message', (d) => events.push(JSON.parse(d.toString())));

  let innings = 1;
  let guard = 0;
  while (innings === 1 && guard < 20) {
    guard += 1;
    const res = await (
      await fetch(`${base}/api/matches/${id}/simulate`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ action: 'ball' }),
      })
    ).json();
    innings = res.match.innings;
  }
  assert.equal(innings, 2, 'Expected rollover to innings 2');

  let summaryEvent = null;
  for (let i = 0; i < 40; i++) {
    summaryEvent = events.find((e) => e.type === 'innings_summary');
    if (summaryEvent) break;
    await new Promise((r) => setTimeout(r, 250));
  }
  assert.ok(summaryEvent, 'Expected innings_summary WS event');
  assert.equal(summaryEvent.summary.highlights.length, 3, 'Expected 3 highlights');

  const saved = await Match.findOne({ matchId: id }).lean();
  assert.equal(saved.inningsSummaries.length, 1);

  console.log('[verify:g2] PASS:', JSON.stringify(summaryEvent.summary, null, 2));
} finally {
  ws?.close();
  await Promise.all([
    Ball.deleteMany({ matchId: id }),
    Match.deleteOne({ matchId: id }),
    User.deleteOne({ email }),
  ]);
  await mongoose.connection.close();
}
