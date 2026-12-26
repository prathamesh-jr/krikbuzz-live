import 'dotenv/config';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDB } from '../src/config/db.js';
import User from '../src/models/User.js';

const DEMO_USERS = [
  {
    name: 'Demo Fan',
    email: process.env.TEST_FAN_EMAIL || 'fan@krikbuzz.live',
    password: process.env.TEST_FAN_PASSWORD || 'FanPass123!',
    role: 'fan',
  },
  {
    name: 'Demo Admin',
    email: process.env.TEST_ADMIN_EMAIL || 'admin@krikbuzz.live',
    password: process.env.TEST_ADMIN_PASSWORD || 'AdminPass123!',
    role: 'admin',
  },
];

await connectDB();

for (const u of DEMO_USERS) {
  const passwordHash = await bcrypt.hash(u.password, 10);
  await User.updateOne(
    { email: u.email.toLowerCase() },
    {
      $set: {
        name: u.name,
        email: u.email.toLowerCase(),
        passwordHash,
        role: u.role,
      },
    },
    { upsert: true }
  );
  console.log(`[seed:users] Upserted ${u.role}: ${u.email}`);
}

await mongoose.connection.close();
