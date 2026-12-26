import mongoose from 'mongoose';

const teamSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    shortName: { type: String, required: true, trim: true, uppercase: true },
  },
  { _id: false }
);

const scoreSchema = new mongoose.Schema(
  {
    runs: { type: Number, default: 0, min: 0 },
    wickets: { type: Number, default: 0, min: 0, max: 10 },
    overs: { type: Number, default: 0, min: 0 },
    balls: { type: Number, default: 0, min: 0 },
  },
  { _id: false }
);

const inningsSummarySchema = new mongoose.Schema(
  {
    innings: { type: Number, required: true, min: 1 },
    battingTeam: { type: String, default: '' },
    runs: { type: Number, required: true, min: 0 },
    wickets: { type: Number, required: true, min: 0 },
    overs: { type: String, default: '0.0' },
    summary: { type: String, required: true },
    highlights: { type: [String], default: [] },
    source: { type: String, enum: ['ai', 'stats'], default: 'stats' },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const matchSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    teamA: {
      type: teamSchema,
      required: true,
    },
    teamB: {
      type: teamSchema,
      required: true,
    },
    status: {
      type: String,
      enum: ['upcoming', 'live', 'completed'],
      default: 'upcoming',
    },
    venue: {
      type: String,
      default: '',
      trim: true,
    },
    oversLimit: {
      type: Number,
      default: 20,
      min: 1,
    },
    innings: {
      type: Number,
      default: 1,
      min: 1,
    },
    round: {
      type: Number,
      default: 1,
      min: 1,
    },
    legalBalls: {
      type: Number,
      default: 0,
      min: 0,
    },
    target: {
      type: Number,
      default: null,
      min: 1,
    },
    score: {
      type: scoreSchema,
      default: () => ({}),
    },
    inningsSummaries: {
      type: [inningsSummarySchema],
      default: [],
    },
  },
  { timestamps: true }
);

export default mongoose.model('Match', matchSchema);
