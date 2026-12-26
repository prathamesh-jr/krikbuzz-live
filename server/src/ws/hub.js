import { WebSocket, WebSocketServer } from 'ws';
import Ball from '../models/Ball.js';
import Match from '../models/Match.js';

const rooms = new Map();
let wss = null;
let heartbeatTimer = null;

function addClient(matchId, client) {
  let set = rooms.get(matchId);
  if (!set) {
    set = new Set();
    rooms.set(matchId, set);
  }
  set.add(client);
}

function removeClient(matchId, client) {
  const set = rooms.get(matchId);
  if (!set) return;
  set.delete(client);
  if (set.size === 0) {
    rooms.delete(matchId);
  }
}

function toBallMessage(ballDoc) {
  const payload =
    ballDoc && typeof ballDoc.toObject === 'function'
      ? ballDoc.toObject()
      : ballDoc;
  return {
    seq: payload.seq,
    message: JSON.stringify({ type: 'ball', ...payload }),
  };
}

export function broadcastBall(matchId, ballDoc) {
  const set = rooms.get(matchId);
  if (!set || set.size === 0) return;

  const item = toBallMessage(ballDoc);

  for (const client of set) {
    if (client.ws.readyState !== WebSocket.OPEN) continue;
    if (client.replaying) {
      client.buffered.push(item);
    } else {
      client.ws.send(item.message);
    }
  }
}

export function broadcastChat(matchId, chatDoc) {
  const set = rooms.get(matchId);
  if (!set || set.size === 0) return;

  const payload =
    chatDoc && typeof chatDoc.toObject === 'function'
      ? chatDoc.toObject()
      : chatDoc;
  const message = JSON.stringify({ type: 'chat', ...payload });

  for (const client of set) {
    if (client.ws.readyState !== WebSocket.OPEN) continue;
    client.ws.send(message);
  }
}

export function broadcastEvent(matchId, eventPayload) {
  const set = rooms.get(matchId);
  if (!set || set.size === 0) return;

  const message = JSON.stringify(eventPayload);

  for (const client of set) {
    if (client.ws.readyState !== WebSocket.OPEN) continue;
    client.ws.send(message);
  }
}

export function broadcastCommentary(matchId, seq, commentary) {
  broadcastEvent(matchId, {
    type: 'commentary',
    matchId,
    seq,
    commentary,
  });
}

function parseConnectionParams(reqUrl = '') {
  const url = new URL(reqUrl, 'http://localhost');
  const matchId = (url.searchParams.get('matchId') || '').trim();
  const rawSince = url.searchParams.get('since');
  const parsedSince = rawSince === null ? 0 : Number.parseInt(rawSince, 10);
  const since =
    Number.isFinite(parsedSince) && parsedSince >= 0 ? parsedSince : 0;
  return { matchId, since };
}

export function initWsHub(httpServer) {
  if (wss) return wss;

  wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', async (ws, req) => {
    const { matchId, since } = parseConnectionParams(req.url);

    if (!matchId) {
      ws.close(1008, 'matchId query parameter is required');
      return;
    }

    ws.isAlive = true;
    ws.on('pong', () => {
      ws.isAlive = true;
    });

    const client = { ws, replaying: true, buffered: [] };
    addClient(matchId, client);

    const cleanup = () => removeClient(matchId, client);
    ws.on('close', cleanup);
    ws.on('error', cleanup);

    try {
      const replayQuery = {
        matchId,
        seq: { $gt: since },
      };
      // When opening a fresh view (since=0), only replay balls from the current match round
      if (since === 0) {
        const matchDoc = await Match.findOne({ matchId }).select('round').lean();
        if (matchDoc?.round) {
          replayQuery.round = matchDoc.round;
        }
      }

      const missed = await Ball.find(replayQuery)
        .sort({ seq: 1 })
        .lean();

      if (ws.readyState !== WebSocket.OPEN) {
        cleanup();
        return;
      }

      let lastSentSeq = since;
      for (const ball of missed) {
        if (ws.readyState !== WebSocket.OPEN) break;
        const { seq, message } = toBallMessage(ball);
        ws.send(message);
        if (seq > lastSentSeq) lastSentSeq = seq;
      }

      // Flush any live balls that arrived while replay query was in flight
      if (ws.readyState === WebSocket.OPEN && client.buffered.length > 0) {
        client.buffered.sort((a, b) => a.seq - b.seq);
        for (const item of client.buffered) {
          if (item.seq > lastSentSeq && ws.readyState === WebSocket.OPEN) {
            ws.send(item.message);
            lastSentSeq = item.seq;
          }
        }
      }
    } catch (err) {
      console.error(`[ws] Replay failed for matchId="${matchId}":`, err.message);
    } finally {
      client.replaying = false;
      client.buffered = [];
    }
  });

  heartbeatTimer = setInterval(() => {
    if (!wss) return;
    for (const ws of wss.clients) {
      if (ws.isAlive === false) {
        ws.terminate();
        continue;
      }
      ws.isAlive = false;
      ws.ping();
    }
  }, 30000);

  return wss;
}

export function closeWsHub() {
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }

  rooms.clear();

  if (!wss) return Promise.resolve();

  const current = wss;
  wss = null;

  for (const ws of current.clients) {
    ws.terminate();
  }

  return new Promise((resolve) => current.close(() => resolve()));
}
