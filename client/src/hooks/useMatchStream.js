import { useEffect, useRef, useState } from 'react';
import { buildWsUrl } from '../api.js';

const MAX_BACKOFF_MS = 10000;

export function useMatchStream(
  matchId,
  { onBall, onChat, onCommentary, onLeaderboardUpdate, onInningsSummary, onMatchLoop } = {}
) {
  const [status, setStatus] = useState('offline');
  const lastSeqRef = useRef(0);
  const onBallRef = useRef(onBall);
  const onChatRef = useRef(onChat);
  const onCommentaryRef = useRef(onCommentary);
  const onLeaderboardRef = useRef(onLeaderboardUpdate);
  const onSummaryRef = useRef(onInningsSummary);
  const onLoopRef = useRef(onMatchLoop);

  onBallRef.current = onBall;
  onChatRef.current = onChat;
  onCommentaryRef.current = onCommentary;
  onLeaderboardRef.current = onLeaderboardUpdate;
  onSummaryRef.current = onInningsSummary;
  onLoopRef.current = onMatchLoop;

  useEffect(() => {
    lastSeqRef.current = 0;
  }, [matchId]);

  useEffect(() => {
    if (!matchId) {
      setStatus('offline');
      return undefined;
    }

    let active = true;
    let ws = null;
    let reconnectTimer = null;
    let attempt = 0;

    const connect = () => {
      if (!active) return;

      setStatus(attempt === 0 ? 'connecting' : 'reconnecting');
      const url = buildWsUrl(matchId, lastSeqRef.current);
      ws = new WebSocket(url);

      ws.onopen = () => {
        if (!active) {
          ws.close();
          return;
        }
        attempt = 0;
        setStatus('live');
      };

      ws.onmessage = (event) => {
        if (!active) return;
        try {
          const msg = JSON.parse(event.data);
          if (msg?.type === 'ball') {
            if (typeof msg.seq === 'number' && msg.seq > lastSeqRef.current) {
              lastSeqRef.current = msg.seq;
            }
            onBallRef.current?.(msg);
          } else if (msg?.type === 'chat') {
            onChatRef.current?.(msg);
          } else if (msg?.type === 'commentary') {
            onCommentaryRef.current?.(msg);
          } else if (msg?.type === 'leaderboard_update') {
            onLeaderboardRef.current?.(msg);
          } else if (msg?.type === 'innings_summary') {
            onSummaryRef.current?.(msg);
          } else if (msg?.type === 'match_loop') {
            onLoopRef.current?.(msg);
          }
        } catch {
          // Ignore malformed WS frames
        }
      };

      ws.onerror = () => {
        // onclose handles reconnect
      };

      ws.onclose = () => {
        if (!active) return;
        setStatus('reconnecting');
        const delay = Math.min(1000 * 2 ** attempt, MAX_BACKOFF_MS);
        attempt += 1;
        reconnectTimer = setTimeout(connect, delay);
      };
    };

    connect();

    return () => {
      active = false;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
        ws.close();
      }
    };
  }, [matchId]);

  return { status, lastSeqRef };
}
