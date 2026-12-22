import mongoose from 'mongoose';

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
    predictedRuns: {
      type: Number,
      required: true,
      min: 0,
    },
    predictedWicket: {
      type: Boolean,
      default: false,
    },
    actualRuns: {
      type: Number,
      default: null,
    },
    points: {
      type: Number,
      default: 0,
    },
    resolved: {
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
