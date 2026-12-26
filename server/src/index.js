import 'dotenv/config';
import http from 'node:http';
import mongoose from 'mongoose';
import { connectDB } from './config/db.js';
import { seedDemoMatch } from './config/seed.js';
import { createApp } from './app.js';
import { closeWsHub, initWsHub } from './ws/hub.js';
import { startSimulator, stopAllSimulators } from './services/simulator.js';

const PORT = Number(process.env.PORT) || 5000;
const AUTO_SIM_DEMO = process.env.AUTO_SIM_DEMO !== 'false';

async function start() {
  await connectDB();
  await seedDemoMatch();

  const app = createApp();
  const server = http.createServer(app);
  initWsHub(server);

  server.listen(PORT, () => {
    console.log(`[server] Listening on http://localhost:${PORT} (ws on /ws)`);
    if (AUTO_SIM_DEMO) {
      startSimulator('demo');
      console.log("[simulator] Always-live 'demo' match simulator started (1 ball / 3s, looping).");
    }
  });

  const shutdown = (signal) => {
    console.log(`[server] Received ${signal}, shutting down...`);
    stopAllSimulators();
    closeWsHub().finally(() => {
      server.close(async () => {
        try {
          await mongoose.connection.close();
          console.log('[server] Shutdown complete.');
          process.exit(0);
        } catch (err) {
          console.error('[server] Error closing MongoDB connection:', err);
          process.exit(1);
        }
      });
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch((err) => {
  console.error('[server] Failed to start:', err.message);
  process.exit(1);
});
