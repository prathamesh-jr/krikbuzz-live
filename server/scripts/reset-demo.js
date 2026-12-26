import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from '../src/config/db.js';
import Match from '../src/models/Match.js';
import Ball from '../src/models/Ball.js';
import Prediction from '../src/models/Prediction.js';

await connectDB();
const delBalls = await Ball.deleteMany({ matchId: 'demo' });
const delPreds = await Prediction.deleteMany({ matchId: 'demo' });
await Match.updateOne(
  { matchId: 'demo' },
  {
    $set: {
      round: 1,
      innings: 1,
      legalBalls: 0,
      target: null,
      status: 'upcoming',
      score: { runs: 0, wickets: 0, overs: 0, balls: 0 },
      inningsSummaries: [],
    },
  }
);
console.log(
  `[reset:demo] Cleaned demo match (removed ${delBalls.deletedCount} balls, ${delPreds.deletedCount} predictions).`
);
await mongoose.connection.close();
