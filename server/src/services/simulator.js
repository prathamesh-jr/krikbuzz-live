import Ball from '../models/Ball.js';
import Match from '../models/Match.js';
import Prediction, {
  getAdjacentBuckets,
  runsToBucket,
} from '../models/Prediction.js';
import {
  broadcastBall,
  broadcastCommentary,
  broadcastEvent,
} from '../ws/hub.js';
import { generateBallCommentary, generateInningsSummary } from './gemini.js';
import {
  buildInningsSummaryFacts,
  fallbackInningsSummary,
} from './matchStats.js';

const SIM_INTERVAL_MS = 3000;

const TEAM_LINEUPS = {
  IND: ['R. Sharma', 'S. Gill', 'V. Kohli', 'S. Yadav', 'H. Pandya', 'R. Jadeja', 'J. Bumrah'],
  AUS: ['T. Head', 'D. Warner', 'M. Marsh', 'G. Maxwell', 'M. Stoinis', 'P. Cummins', 'M. Starc'],
};

const FALLBACK_BATTERS = ['Opener A', 'Opener B', 'No. 3 Batter', 'Middle Order', 'Finisher'];
const FALLBACK_BOWLERS = ['Paceman 1', 'Spinner 1', 'Paceman 2', 'All-Rounder'];
const WICKET_TYPES = ['bowled', 'caught', 'lbw', 'run out', 'stumped'];

const OUTCOME_WEIGHTS = [
  { kind: 'dot', weight: 28 },
  { kind: '1', weight: 30 },
  { kind: '2', weight: 10 },
  { kind: '3', weight: 2 },
  { kind: '4', weight: 12 },
  { kind: '6', weight: 6 },
  { kind: 'wide', weight: 4 },
  { kind: 'noball', weight: 2 },
  { kind: 'wicket', weight: 6 },
];

const TOTAL_WEIGHT = OUTCOME_WEIGHTS.reduce((sum, item) => sum + item.weight, 0);

const simulators = new Map();

function getState(matchId) {
  let state = simulators.get(matchId);
  if (!state) {
    state = { timer: null, queue: Promise.resolve() };
    simulators.set(matchId, state);
  }
  return state;
}

function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function rollOutcome() {
  let r = Math.random() * TOTAL_WEIGHT;
  for (const item of OUTCOME_WEIGHTS) {
    r -= item.weight;
    if (r <= 0) return item.kind;
  }
  return 'dot';
}

function getPlayerPools(match) {
  const battingShort =
    match.innings === 1 ? match.teamA?.shortName : match.teamB?.shortName;
  const bowlingShort =
    match.innings === 1 ? match.teamB?.shortName : match.teamA?.shortName;

  const batters = TEAM_LINEUPS[battingShort] || FALLBACK_BATTERS;
  const bowlers = TEAM_LINEUPS[bowlingShort] || FALLBACK_BOWLERS;
  return { batters, bowlers };
}

function buildDelivery(outcome, batter, bowler) {
  switch (outcome) {
    case 'dot':
      return {
        isLegal: true,
        runs: 0,
        extras: { type: 'none', runs: 0 },
        isWicket: false,
        wicketType: '',
        commentary: `${bowler} to ${batter}, no run. Good tight line.`,
      };
    case '1':
      return {
        isLegal: true,
        runs: 1,
        extras: { type: 'none', runs: 0 },
        isWicket: false,
        wicketType: '',
        commentary: `${bowler} to ${batter}, 1 run, pushed into the gap.`,
      };
    case '2':
      return {
        isLegal: true,
        runs: 2,
        extras: { type: 'none', runs: 0 },
        isWicket: false,
        wicketType: '',
        commentary: `${bowler} to ${batter}, 2 runs, crisp drive and quick running.`,
      };
    case '3':
      return {
        isLegal: true,
        runs: 3,
        extras: { type: 'none', runs: 0 },
        isWicket: false,
        wicketType: '',
        commentary: `${bowler} to ${batter}, 3 runs, chased down right inside the rope.`,
      };
    case '4':
      return {
        isLegal: true,
        runs: 4,
        extras: { type: 'none', runs: 0 },
        isWicket: false,
        wicketType: '',
        commentary: `${bowler} to ${batter}, FOUR! Pierced the infield cleanly.`,
      };
    case '6':
      return {
        isLegal: true,
        runs: 6,
        extras: { type: 'none', runs: 0 },
        isWicket: false,
        wicketType: '',
        commentary: `${bowler} to ${batter}, SIX! Launched high over long-on!`,
      };
    case 'wide':
      return {
        isLegal: false,
        runs: 0,
        extras: { type: 'wide', runs: 1 },
        isWicket: false,
        wicketType: '',
        commentary: `${bowler} to ${batter}, WIDE! Strays outside the tramline.`,
      };
    case 'noball': {
      const batRuns = pickRandom([0, 0, 1, 4]);
      return {
        isLegal: false,
        runs: batRuns,
        extras: { type: 'noball', runs: 1 },
        isWicket: false,
        wicketType: '',
        commentary: `${bowler} to ${batter}, NO BALL! Overstepped${
          batRuns > 0 ? `, plus ${batRuns} run${batRuns > 1 ? 's' : ''}` : ''
        }. Free hit coming up!`,
      };
    }
    case 'wicket': {
      const wicketType = pickRandom(WICKET_TYPES);
      return {
        isLegal: true,
        runs: 0,
        extras: { type: 'none', runs: 0 },
        isWicket: true,
        wicketType,
        commentary: `${bowler} to ${batter}, OUT (${wicketType})! Big breakthrough!`,
      };
    }
    default:
      return {
        isLegal: true,
        runs: 0,
        extras: { type: 'none', runs: 0 },
        isWicket: false,
        wicketType: '',
        commentary: `${bowler} to ${batter}, no run.`,
      };
  }
}

function createHttpError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

async function scoreOverPredictions(matchId, innings, over) {
  const overBalls = await Ball.find({ matchId, innings, over })
    .select('runs extras')
    .lean();

  const actualRuns = overBalls.reduce(
    (sum, b) => sum + (b.runs || 0) + (b.extras?.runs || 0),
    0
  );
  const winningBucket = runsToBucket(actualRuns);
  const adjacentBuckets = getAdjacentBuckets(winningBucket);

  const filterBase = { matchId, innings, over, scored: false };

  // 10 points for exact bucket match
  await Prediction.updateMany(
    { ...filterBase, bucket: winningBucket },
    { $set: { scored: true, pointsAwarded: 10, actualRuns } }
  );

  // 3 points for immediately adjacent bucket
  if (adjacentBuckets.length > 0) {
    await Prediction.updateMany(
      { ...filterBase, bucket: { $in: adjacentBuckets } },
      { $set: { scored: true, pointsAwarded: 3, actualRuns } }
    );
  }

  // 0 points for all other buckets
  await Prediction.updateMany(
    {
      ...filterBase,
      bucket: { $nin: [winningBucket, ...adjacentBuckets] },
    },
    { $set: { scored: true, pointsAwarded: 0, actualRuns } }
  );

  return { actualRuns, winningBucket, adjacentBuckets };
}

function enrichBallCommentaryAsync(matchId, ballObj, matchSnapshot) {
  const fallback = ballObj.commentary;

  generateBallCommentary(ballObj, matchSnapshot)
    .then(async (aiCommentary) => {
      if (!aiCommentary || aiCommentary === fallback) return;
      await Ball.updateOne(
        { matchId, seq: ballObj.seq },
        { $set: { commentary: aiCommentary } }
      );
      broadcastCommentary(matchId, ballObj.seq, aiCommentary);
    })
    .catch((err) => {
      console.warn(
        `[gemini] Async commentary failed for ${matchId}#${ballObj.seq}: ${err.message}`
      );
    });
}

function generateAndPersistInningsSummaryAsync(matchId, inningsNumber) {
  (async () => {
    const [matchDoc, balls] = await Promise.all([
      Match.findOne({ matchId }).lean(),
      Ball.find({ matchId }).sort({ seq: 1 }).lean(),
    ]);
    if (!matchDoc) return;

    const facts = buildInningsSummaryFacts(matchDoc, balls, inningsNumber);
    const aiResult = await generateInningsSummary(facts, fallbackInningsSummary);

    const entry = {
      innings: inningsNumber,
      battingTeam: facts.battingTeam,
      runs: facts.runs,
      wickets: facts.wickets,
      overs: facts.overs,
      summary: aiResult.summary,
      highlights: aiResult.highlights,
      source: aiResult.source,
      createdAt: new Date(),
    };

    await Match.updateOne(
      { matchId },
      { $pull: { inningsSummaries: { innings: inningsNumber } } }
    );
    await Match.updateOne(
      { matchId },
      { $push: { inningsSummaries: entry } }
    );

    broadcastEvent(matchId, {
      type: 'innings_summary',
      matchId,
      summary: entry,
    });
  })().catch((err) => {
    console.warn(
      `[gemini] Innings summary error for ${matchId} inn ${inningsNumber}: ${err.message}`
    );
  });
}

async function generateAndPersistBall(matchId) {
  const match = await Match.findOne({ matchId });
  if (!match) {
    throw createHttpError(404, `Match '${matchId}' not found.`);
  }

  if (match.status === 'completed') {
    stopSimulator(matchId);
    throw createHttpError(409, `Match '${matchId}' is already completed.`);
  }

  const lastBall = await Ball.findOne({ matchId })
    .sort({ seq: -1 })
    .select('seq')
    .lean();
  const seq = (lastBall?.seq ?? 0) + 1;

  const prevLegalBalls = match.legalBalls ?? 0;
  const innings = match.innings;
  const over = Math.floor(prevLegalBalls / 6);
  const ballInOver = (prevLegalBalls % 6) + 1;

  const { batters, bowlers } = getPlayerPools(match);
  const batter = batters[match.score.wickets % batters.length];
  const bowler = bowlers[over % bowlers.length];

  const delivery = buildDelivery(rollOutcome(), batter, bowler);
  const totalRuns = delivery.runs + delivery.extras.runs;

  const nextLegalBalls = delivery.isLegal ? prevLegalBalls + 1 : prevLegalBalls;
  const matchSnapshot = {
    innings,
    target: match.target,
    score: {
      runs: match.score.runs + totalRuns,
      wickets: match.score.wickets + (delivery.isWicket ? 1 : 0),
      overs: Math.floor(nextLegalBalls / 6),
      balls: nextLegalBalls % 6,
    },
  };

  const ballDraft = {
    matchId,
    seq,
    innings,
    over,
    ballInOver,
    runs: delivery.runs,
    extras: delivery.extras,
    isWicket: delivery.isWicket,
    wicketType: delivery.wicketType,
    batter,
    bowler,
    commentary: delivery.commentary,
  };

  const ballDoc = await Ball.create(ballDraft);

  if (match.status === 'upcoming') {
    match.status = 'live';
  }

  match.score.runs += totalRuns;
  if (delivery.isWicket) {
    match.score.wickets += 1;
  }

  if (delivery.isLegal) {
    match.legalBalls = nextLegalBalls;
  }
  match.score.overs = Math.floor(match.legalBalls / 6);
  match.score.balls = match.legalBalls % 6;

  let overSummary = null;
  const overCompleted = delivery.isLegal && match.legalBalls % 6 === 0;
  if (overCompleted) {
    overSummary = await scoreOverPredictions(matchId, innings, over);
  }

  let endedInnings = null;
  const maxBalls = match.oversLimit * 6;
  if (
    match.innings === 1 &&
    (match.legalBalls >= maxBalls || match.score.wickets >= 10)
  ) {
    endedInnings = 1;
    match.target = match.score.runs + 1;
    match.innings = 2;
    match.legalBalls = 0;
    match.score = { runs: 0, wickets: 0, overs: 0, balls: 0 };
  } else if (
    match.innings === 2 &&
    ((match.target !== null && match.score.runs >= match.target) ||
      match.legalBalls >= maxBalls ||
      match.score.wickets >= 10)
  ) {
    endedInnings = 2;
    match.status = 'completed';
    stopSimulator(matchId);
  }

  await match.save();

  const ballObj = ballDoc.toObject();
  // Broadcast immediately so AI commentary NEVER blocks the live feed (<1s fan-out)
  broadcastBall(matchId, ballObj);

  if (overSummary) {
    broadcastEvent(matchId, {
      type: 'leaderboard_update',
      matchId,
      innings,
      over,
      ...overSummary,
    });
  }

  if (endedInnings !== null) {
    generateAndPersistInningsSummaryAsync(matchId, endedInnings);
  }

  // Generate AI commentary strictly from ball data in the background
  enrichBallCommentaryAsync(matchId, ballObj, matchSnapshot);

  return { ball: ballObj, match: match.toObject() };
}

export function emitSingleBall(matchId) {
  const state = getState(matchId);
  const run = state.queue.then(() => generateAndPersistBall(matchId));
  state.queue = run.catch(() => {});
  return run;
}

export function isSimulatorRunning(matchId) {
  return Boolean(simulators.get(matchId)?.timer);
}

export function startSimulator(matchId) {
  const state = getState(matchId);
  if (state.timer) return false;

  state.timer = setInterval(() => {
    emitSingleBall(matchId).catch((err) => {
      if (err?.statusCode === 404 || err?.statusCode === 409) {
        stopSimulator(matchId);
        return;
      }
      console.error(`[simulator] Error emitting ball for "${matchId}":`, err.message);
    });
  }, SIM_INTERVAL_MS);

  return true;
}

export function stopSimulator(matchId) {
  const state = simulators.get(matchId);
  if (!state?.timer) return false;
  clearInterval(state.timer);
  state.timer = null;
  return true;
}

export function stopAllSimulators() {
  for (const matchId of simulators.keys()) {
    stopSimulator(matchId);
  }
}
