import { Router } from 'express';
import Match from '../models/Match.js';
import Ball from '../models/Ball.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import {
  emitSingleBall,
  isSimulatorRunning,
  startSimulator,
  stopSimulator,
} from '../services/simulator.js';

const router = Router();

router.get('/', async (_req, res, next) => {
  try {
    const matches = await Match.find().sort({ createdAt: 1 }).lean();
    return res.status(200).json({ matches });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id/balls', async (req, res, next) => {
  try {
    const matchId = req.params.id.trim();
    const rawSince = req.query.since;
    const since = rawSince === undefined ? 0 : Number(rawSince);

    if (!Number.isInteger(since) || since < 0) {
      return res
        .status(400)
        .json({ error: 'Query parameter "since" must be a non-negative integer.' });
    }

    const exists = await Match.exists({ matchId });
    if (!exists) {
      return res.status(404).json({ error: `Match '${matchId}' not found.` });
    }

    const balls = await Ball.find({
      matchId,
      seq: { $gt: since },
    })
      .sort({ seq: 1 })
      .lean();

    return res.status(200).json({ balls });
  } catch (err) {
    return next(err);
  }
});

router.post(
  '/:id/simulate',
  authenticate,
  requireRole('admin'),
  async (req, res, next) => {
    try {
      const matchId = req.params.id.trim();
      const action = req.body?.action;

      if (!['start', 'stop', 'ball'].includes(action)) {
        return res
          .status(400)
          .json({ error: 'Invalid action. Expected "start", "stop", or "ball".' });
      }

      const match = await Match.findOne({ matchId }).lean();
      if (!match) {
        return res.status(404).json({ error: `Match '${matchId}' not found.` });
      }

      if (action === 'stop') {
        stopSimulator(matchId);
        return res.status(200).json({
          matchId,
          action: 'stop',
          running: false,
        });
      }

      if (match.status === 'completed') {
        return res
          .status(409)
          .json({ error: `Match '${matchId}' is already completed.` });
      }

      if (action === 'start') {
        startSimulator(matchId);
        return res.status(200).json({
          matchId,
          action: 'start',
          running: isSimulatorRunning(matchId),
        });
      }

      const { ball, match: updatedMatch } = await emitSingleBall(matchId);
      return res.status(200).json({
        matchId,
        action: 'ball',
        ball,
        match: updatedMatch,
      });
    } catch (err) {
      return next(err);
    }
  }
);

export default router;
