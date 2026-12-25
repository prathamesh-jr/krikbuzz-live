export function buildMatchFacts(match, balls) {
  const battingMap = new Map();
  const bowlingMap = new Map();
  const oversMap = new Map();

  let totalRuns = 0;
  let totalWickets = 0;
  let totalLegalBalls = 0;
  let fours = 0;
  let sixes = 0;
  let wides = 0;
  let noBalls = 0;
  let extrasRuns = 0;

  for (const b of balls) {
    const isWide = b.extras?.type === 'wide';
    const isNoBall = b.extras?.type === 'noball';
    const isLegal = !isWide && !isNoBall;
    const extraRun = b.extras?.runs || 0;
    const ballTotal = (b.runs || 0) + extraRun;

    totalRuns += ballTotal;
    extrasRuns += extraRun;
    if (isWide) wides += 1;
    if (isNoBall) noBalls += 1;
    if (isLegal) totalLegalBalls += 1;
    if (b.isWicket) totalWickets += 1;
    if (b.runs === 4) fours += 1;
    if (b.runs === 6) sixes += 1;

    // Batter stats
    const batName = b.batter || 'Unknown Batter';
    const bat = battingMap.get(batName) || {
      name: batName,
      runs: 0,
      ballsFaced: 0,
      fours: 0,
      sixes: 0,
      out: false,
    };
    bat.runs += b.runs || 0;
    if (!isWide) bat.ballsFaced += 1;
    if (b.runs === 4) bat.fours += 1;
    if (b.runs === 6) bat.sixes += 1;
    if (b.isWicket) bat.out = true;
    battingMap.set(batName, bat);

    // Bowler stats
    const bowlName = b.bowler || 'Unknown Bowler';
    const bowl = bowlingMap.get(bowlName) || {
      name: bowlName,
      runsConceded: 0,
      legalBalls: 0,
      wickets: 0,
      wides: 0,
      noBalls: 0,
    };
    bowl.runsConceded += ballTotal;
    if (isLegal) bowl.legalBalls += 1;
    if (b.isWicket) bowl.wickets += 1;
    if (isWide) bowl.wides += 1;
    if (isNoBall) bowl.noBalls += 1;
    bowlingMap.set(bowlName, bowl);

    // Over breakdown
    const overKey = `${b.innings}-${b.over}`;
    const ov = oversMap.get(overKey) || {
      innings: b.innings,
      overNumber: b.over + 1,
      runs: 0,
      wickets: 0,
      legalBalls: 0,
    };
    ov.runs += ballTotal;
    if (b.isWicket) ov.wickets += 1;
    if (isLegal) ov.legalBalls += 1;
    oversMap.set(overKey, ov);
  }

  const batters = [...battingMap.values()]
    .map((x) => ({
      ...x,
      strikeRate:
        x.ballsFaced > 0 ? Number(((x.runs * 100) / x.ballsFaced).toFixed(1)) : 0,
    }))
    .sort((a, b) => b.runs - a.runs || a.ballsFaced - b.ballsFaced);

  const bowlers = [...bowlingMap.values()]
    .map((x) => ({
      ...x,
      overs: `${Math.floor(x.legalBalls / 6)}.${x.legalBalls % 6}`,
      economy:
        x.legalBalls > 0
          ? Number(((x.runsConceded * 6) / x.legalBalls).toFixed(2))
          : 0,
    }))
    .sort((a, b) => b.wickets - a.wickets || a.economy - b.economy);

  const currentLegalBalls = match.legalBalls ?? 0;
  const currentRunRate =
    currentLegalBalls > 0
      ? Number(((match.score.runs * 6) / currentLegalBalls).toFixed(2))
      : 0;

  return {
    match: {
      matchId: match.matchId,
      title: match.title,
      teamA: match.teamA?.name,
      teamB: match.teamB?.name,
      venue: match.venue || null,
      status: match.status,
      innings: match.innings,
      oversLimit: match.oversLimit,
      target: match.target ?? null,
      currentScore: `${match.score.runs}/${match.score.wickets}`,
      currentOvers: `${match.score.overs}.${match.score.balls}`,
      currentLegalBalls,
      currentRunRate,
    },
    totals: {
      deliveriesRecorded: balls.length,
      totalRunsAllInnings: totalRuns,
      totalWicketsAllInnings: totalWickets,
      totalLegalBallsAllInnings: totalLegalBalls,
      fours,
      sixes,
      extrasRuns,
      wides,
      noBalls,
    },
    topScorer: batters[0] || null,
    topWicketTaker: bowlers[0] && bowlers[0].wickets > 0 ? bowlers[0] : null,
    batters,
    bowlers,
    oversBreakdown: [...oversMap.values()],
    recentBalls: balls.slice(-5).map((b) => ({
      seq: b.seq,
      innings: b.innings,
      ball: `${b.over}.${b.ballInOver}`,
      batter: b.batter,
      bowler: b.bowler,
      runs: b.runs,
      extras: b.extras,
      isWicket: b.isWicket,
      wicketType: b.wicketType || null,
    })),
  };
}

export function fallbackAnswerFromFacts(question, facts) {
  const q = question.toLowerCase();

  if (facts.totals.deliveriesRecorded === 0) {
    return {
      answered: false,
      answer: 'No deliveries have been bowled yet, so there are no match stats to report.',
      source: 'stats',
    };
  }

  if (/(top scorer|most runs|highest scorer|leading scorer)/.test(q) && facts.topScorer) {
    const t = facts.topScorer;
    return {
      answered: true,
      answer: `${t.name} is the top scorer with ${t.runs} runs off ${t.ballsFaced} balls (${t.fours} fours, ${t.sixes} sixes, SR ${t.strikeRate}).`,
      source: 'stats',
    };
  }

  if (/(most wickets|top wicket|leading bowler|best bowler|wickets)/.test(q)) {
    if (!facts.topWicketTaker) {
      return {
        answered: true,
        answer: 'No wickets have fallen yet in the stored match data.',
        source: 'stats',
      };
    }
    const w = facts.topWicketTaker;
    return {
      answered: true,
      answer: `${w.name} leads with ${w.wickets} wicket${w.wickets === 1 ? '' : 's'} for ${w.runsConceded} runs in ${w.overs} overs (econ ${w.economy}).`,
      source: 'stats',
    };
  }

  if (/(run rate|crr)/.test(q)) {
    return {
      answered: true,
      answer: `The current run rate is ${facts.match.currentRunRate} at ${facts.match.currentScore} (${facts.match.currentOvers} overs).`,
      source: 'stats',
    };
  }

  if (/(sixes|6s)/.test(q)) {
    return {
      answered: true,
      answer: `There have been ${facts.totals.sixes} six${facts.totals.sixes === 1 ? '' : 'es'} in the stored match data.`,
      source: 'stats',
    };
  }

  if (/(fours|4s|boundaries)/.test(q)) {
    return {
      answered: true,
      answer: `There have been ${facts.totals.fours} fours and ${facts.totals.sixes} sixes so far.`,
      source: 'stats',
    };
  }

  if (/(score|standing|how many runs)/.test(q)) {
    return {
      answered: true,
      answer: `${facts.match.title} is currently ${facts.match.currentScore} after ${facts.match.currentOvers} overs (innings ${facts.match.innings}, CRR ${facts.match.currentRunRate}).`,
      source: 'stats',
    };
  }

  return {
    answered: false,
    answer: "I can't answer that from the stored match data.",
    source: 'stats',
  };
}

export function buildInningsSummaryFacts(match, allBalls, inningsNumber) {
  const inningsBalls = allBalls.filter((b) => b.innings === inningsNumber);
  const base = buildMatchFacts(
    {
      ...match,
      innings: inningsNumber,
      score: match.score,
      legalBalls: match.legalBalls,
    },
    inningsBalls
  );

  const battingTeam =
    inningsNumber === 2 ? match.teamB?.name : match.teamA?.name;
  const runs = base.totals.totalRunsAllInnings;
  const wickets = base.totals.totalWicketsAllInnings;
  const legalBalls = base.totals.totalLegalBallsAllInnings;
  const overs = `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
  const runRate =
    legalBalls > 0 ? Number(((runs * 6) / legalBalls).toFixed(2)) : 0;

  const bestOver = [...base.oversBreakdown].sort((a, b) => b.runs - a.runs)[0] || null;

  return {
    innings: inningsNumber,
    battingTeam: battingTeam || `Team ${inningsNumber}`,
    runs,
    wickets,
    overs,
    runRate,
    fours: base.totals.fours,
    sixes: base.totals.sixes,
    extras: base.totals.extrasRuns,
    topScorer: base.topScorer,
    topWicketTaker: base.topWicketTaker,
    bestOver,
    target: match.target ?? null,
    status: match.status,
  };
}

export function fallbackInningsSummary(facts) {
  const summary = `${facts.battingTeam} posted ${facts.runs}/${facts.wickets} in ${facts.overs} overs at ${facts.runRate} runs per over.`;
  const highlights = [
    facts.topScorer
      ? `${facts.topScorer.name} top-scored with ${facts.topScorer.runs} off ${facts.topScorer.ballsFaced} balls.`
      : `Innings finished at ${facts.runs}/${facts.wickets}.`,
    facts.topWicketTaker
      ? `${facts.topWicketTaker.name} led the attack with ${facts.topWicketTaker.wickets} wicket${facts.topWicketTaker.wickets === 1 ? '' : 's'}.`
      : `Bowling side kept extras to ${facts.extras}.`,
    facts.bestOver
      ? `Most productive over: Over ${facts.bestOver.overNumber} (${facts.bestOver.runs} runs, ${facts.fours} fours & ${facts.sixes} sixes total).`
      : `Boundaries tally: ${facts.fours} fours and ${facts.sixes} sixes.`,
  ];

  return { summary, highlights, source: 'stats' };
}
