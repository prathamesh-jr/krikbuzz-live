import { Router } from 'express';
import Match from '../models/Match.js';
import Ball from '../models/Ball.js';
import Prediction, { PREDICTION_BUCKETS } from '../models/Prediction.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.post('/:id/predictions', authenticate, async (req, res, next) => {
  try {
    const matchId = req.params.id.trim();
    const innings = Number(req.body?.innings);
    const over = Number(req.body?.over);
    const bucket = req.body?.bucket;

    if (!Number.isInteger(innings) || innings < 1 || innings > 2) {
      return res
        .status(400)
        .json({ error: 'Field "innings" must be an integer (1 or 2).' });
    }
    if (!Number.isInteger(over) || over < 0) {
      return res
        .status(400)
        .json({ error: 'Field "over" must be a non-negative integer.' });
    }
    if (!PREDICTION_BUCKETS.includes(bucket)) {
      return res.status(400).json({
        error: `Field "bucket" must be one of: ${PREDICTION_BUCKETS.join(', ')}.`,
      });
    }

    const match = await Match.findOne({ matchId }).lean();
    if (!match) {
      return res.status(404).json({ error: `Match '${matchId}' not found.` });
    }

    if (over >= match.oversLimit) {
      return res.status(400).json({
        error: `Over ${over} exceeds match overs limit (${match.oversLimit}).`,
      });
    }

    if (match.status === 'completed') {
      return res
        .status(400)
        .json({ error: 'Cannot predict on a completed match.' });
    }

    const currentOver = Math.floor((match.legalBalls ?? 0) / 6);
    if (
      innings < match.innings ||
      (innings === match.innings && over < currentOver)
    ) {
      return res
        .status(400)
        .json({ error: 'Target over has already passed.' });
    }

    const round = match.round || 1;
    const overStarted = await Ball.exists({ matchId, round, innings, over });
    if (overStarted) {
      return res
        .status(400)
        .json({ error: 'Target over has already started.' });
    }

    const prediction = await Prediction.create({
      matchId,
      userId: req.user.userId,
      innings,
      over,
      bucket,
    });

    return res.status(201).json({ prediction: prediction.toObject() });
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({
        error: 'You have already submitted a prediction for this over.',
      });
    }
    return next(err);
  }
});

router.get('/:id/predictions/me', authenticate, async (req, res, next) => {
  try {
    const matchId = req.params.id.trim();

    const exists = await Match.exists({ matchId });
    if (!exists) {
      return res.status(404).json({ error: `Match '${matchId}' not found.` });
    }

    const predictions = await Prediction.find({
      matchId,
      userId: req.user.userId,
    })
      .sort({ innings: 1, over: 1 })
      .lean();

    return res.status(200).json({ predictions });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id/leaderboard', async (req, res, next) => {
  try {
    const matchId = req.params.id.trim();

    const exists = await Match.exists({ matchId });
    if (!exists) {
      return res.status(404).json({ error: `Match '${matchId}' not found.` });
    }

    const leaderboard = await Prediction.aggregate([
      { $match: { matchId } },
      {
        $group: {
          _id: '$userId',
          totalPoints: { $sum: '$pointsAwarded' },
          predictionsCount: { $sum: 1 },
          scoredCount: { $sum: { $cond: ['$scored', 1, 0] } },
          correctCount: {
            $sum: { $cond: [{ $gt: ['$pointsAwarded', 0] }, 1, 0] },
          },
        },
      },
      { $sort: { totalPoints: -1, correctCount: -1, _id: 1 } },
      { $limit: 20 },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'user',
        },
      },
      { $unwind: { path: '$user', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 0,
          userId: '$_id',
          name: { $ifNull: ['$user.name', 'Unknown Fan'] },
          totalPoints: 1,
          predictionsCount: 1,
          scoredCount: 1,
          correctCount: 1,
        },
      },
    ]);

    return res.status(200).json({ leaderboard });
  } catch (err) {
    return next(err);
  }
});

export default router;
