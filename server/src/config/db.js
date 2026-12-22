import dns from 'node:dns';
import mongoose from 'mongoose';

const READY_STATE_LABELS = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

function ensureSrvDnsServers(uri) {
  if (!uri.startsWith('mongodb+srv://')) return;

  const servers = dns.getServers();
  const isLoopbackOnly =
    servers.length > 0 &&
    servers.every((s) => s === '127.0.0.1' || s === '::1');

  if (isLoopbackOnly) {
    dns.setServers(['8.8.8.8', '1.1.1.1']);
  }
}

export function getDbStatus() {
  return READY_STATE_LABELS[mongoose.connection.readyState] ?? 'unknown';
}

export async function connectDB() {
  const uri = process.env.MONGO_URI;

  if (!uri) {
    throw new Error('MONGO_URI environment variable is not set.');
  }

  ensureSrvDnsServers(uri);
  mongoose.set('strictQuery', true);

  await mongoose.connect(uri);
  console.log(
    `[db] Connected to MongoDB: ${mongoose.connection.host}/${mongoose.connection.name}`
  );

  return mongoose.connection;
}
