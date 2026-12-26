import mongoose from 'mongoose';

const extrasSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['none', 'wide', 'noball', 'bye', 'legbye'],
      default: 'none',
    },
    runs: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { _id: false }
);

const ballSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    seq: {
      type: Number,
      required: true,
      min: 1,
    },
    round: {
      type: Number,
      default: 1,
      min: 1,
      index: true,
    },
    innings: {
      type: Number,
      required: true,
      default: 1,
      min: 1,
    },
    over: {
      type: Number,
      required: true,
      min: 0,
    },
    ballInOver: {
      type: Number,
      required: true,
      min: 1,
    },
    runs: {
      type: Number,
      default: 0,
      min: 0,
    },
    extras: {
      type: extrasSchema,
      default: () => ({}),
    },
    isWicket: {
      type: Boolean,
      default: false,
    },
    wicketType: {
      type: String,
      default: '',
      trim: true,
    },
    batter: {
      type: String,
      default: '',
      trim: true,
    },
    bowler: {
      type: String,
      default: '',
      trim: true,
    },
    commentary: {
      type: String,
      default: '',
      trim: true,
    },
  },
  { timestamps: true }
);

ballSchema.index({ matchId: 1, seq: 1 }, { unique: true });

export default mongoose.model('Ball', ballSchema);
