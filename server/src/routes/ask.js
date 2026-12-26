import { Router } from 'express';
import Match from '../models/Match.js';
import Ball from '../models/Ball.js';
import {
  buildMatchFacts,
  fallbackAnswerFromFacts,
} from '../services/matchStats.js';
import { answerMatchQuestion } from '../services/gemini.js';

const router = Router();

router.post('/:id/ask', async (req, res, next) => {
  try {
    const matchId = req.params.id.trim();
    const question =
      typeof req.body?.question === 'string' ? req.body.question.trim() : '';

    if (!question) {
      return res.status(400).json({ error: 'Question is required.' });
    }
    if (question.length > 300) {
      return res
        .status(400)
        .json({ error: 'Question must be 300 characters or fewer.' });
    }

    const match = await Match.findOne({ matchId }).lean();
    if (!match) {
      return res.status(404).json({ error: `Match '${matchId}' not found.` });
    }

    const round = match.round || 1;
    const balls = await Ball.find({ matchId, round }).sort({ seq: 1 }).lean();
    const facts = buildMatchFacts(match, balls);

    if (balls.length === 0) {
      return res.status(200).json({
        answered: false,
        answer:
          'No deliveries have been bowled yet, so there is no stored match data to answer from.',
        source: 'stats',
        summary: {
          score: facts.match.currentScore,
          overs: facts.match.currentOvers,
          deliveries: 0,
        },
      });
    }

    const result = await answerMatchQuestion(
      question,
      facts,
      fallbackAnswerFromFacts
    );

    return res.status(200).json({
      answered: result.answered,
      answer: result.answer,
      source: result.source,
      summary: {
        score: facts.match.currentScore,
        overs: facts.match.currentOvers,
        runRate: facts.match.currentRunRate,
        deliveries: facts.totals.deliveriesRecorded,
        topScorer: facts.topScorer
          ? `${facts.topScorer.name} (${facts.topScorer.runs})`
          : null,
        topWicketTaker: facts.topWicketTaker
          ? `${facts.topWicketTaker.name} (${facts.topWicketTaker.wickets})`
          : null,
      },
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
