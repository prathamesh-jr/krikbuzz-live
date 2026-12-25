import mongoose from 'mongoose';

export const PREDICTION_BUCKETS = ['0-5', '6-10', '11-15', '16+'];

export function runsToBucket(totalRuns) {
  if (totalRuns <= 5) return '0-5';
  if (totalRuns <= 10) return '6-10';
  if (totalRuns <= 15) return '11-15';
  return '16+';
}

export function getPredictionPoints(predictedBucket, winningBucket) {
  const predIdx = PREDICTION_BUCKETS.indexOf(predictedBucket);
  const winIdx = PREDICTION_BUCKETS.indexOf(winningBucket);
  if (predIdx === -1 || winIdx === -1) return 0;
  const diff = Math.abs(predIdx - winIdx);
  if (diff === 0) return 10;
  if (diff === 1) return 3;
  return 0;
}

export function getAdjacentBuckets(bucket) {
  const idx = PREDICTION_BUCKETS.indexOf(bucket);
  if (idx === -1) return [];
  const adj = [];
  if (idx > 0) adj.push(PREDICTION_BUCKETS[idx - 1]);
  if (idx < PREDICTION_BUCKETS.length - 1) adj.push(PREDICTION_BUCKETS[idx + 1]);
  return adj;
}

const predictionSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    innings: {
      type: Number,
      required: true,
      min: 1,
    },
    over: {
      type: Number,
      required: true,
      min: 0,
    },
    bucket: {
      type: String,
      enum: PREDICTION_BUCKETS,
      required: true,
    },
    actualRuns: {
      type: Number,
      default: null,
      min: 0,
    },
    pointsAwarded: {
      type: Number,
      default: 0,
      min: 0,
    },
    scored: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

predictionSchema.index(
  { matchId: 1, userId: 1, innings: 1, over: 1 },
  { unique: true }
);

export default mongoose.model('Prediction', predictionSchema);
