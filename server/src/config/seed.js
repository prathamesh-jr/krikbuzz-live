import Match from '../models/Match.js';

export const DEMO_MATCH_SEED = {
  matchId: 'demo',
  title: 'Demo T20 Clash',
  teamA: { name: 'India XI', shortName: 'IND' },
  teamB: { name: 'Australia XI', shortName: 'AUS' },
  status: 'upcoming',
  venue: 'Demo Cricket Ground',
  oversLimit: 20,
  innings: 1,
  score: {
    runs: 0,
    wickets: 0,
    overs: 0,
    balls: 0,
  },
};

export async function seedDemoMatch() {
  const result = await Match.updateOne(
    { matchId: DEMO_MATCH_SEED.matchId },
    { $setOnInsert: DEMO_MATCH_SEED },
    { upsert: true }
  );

  if (result.upsertedCount > 0) {
    console.log("[seed] Created demo match (matchId: 'demo').");
  } else {
    console.log("[seed] Demo match (matchId: 'demo') already exists.");
  }

  return result;
}
