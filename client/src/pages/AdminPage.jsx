import { useState } from 'react';
import { apiRequest } from '../api.js';
import { Link } from '../router.jsx';
import { BallBadge } from '../components/BallBadge.jsx';
import { TeamFlag } from '../components/TeamFlag.jsx';
import {
  IconLock,
  IconPlay,
  IconShield,
  IconSquare,
  IconZap,
} from '../components/Icons.jsx';

export function AdminPage({
  user,
  matches,
  selectedMatch,
  selectedMatchId,
  onSelectMatch,
  balls,
  onBallEmitted,
  onMatchRefresh,
}) {
  const [busyAction, setBusyAction] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  if (!user || user.role !== 'admin') {
    return (
      <div className="admin-page">
        <div className="surface-card empty-box">
          <div className="empty-icon">
            <IconLock size={22} />
          </div>
          <p className="empty-title">Admin Access Required</p>
          <p className="empty-desc">
            Sign in with an admin account to control the ball-by-ball simulator.
          </p>
          <Link to={user ? '/' : '/auth'} className="btn btn-primary">
            {user ? 'Back to Matches' : 'Sign In'}
          </Link>
        </div>
      </div>
    );
  }

  const trigger = async (action) => {
    if (!selectedMatch) return;
    setBusyAction(action);
    setError('');
    setMessage('');

    try {
      const data = await apiRequest(
        `/api/matches/${selectedMatch.matchId}/simulate`,
        {
          method: 'POST',
          body: JSON.stringify({ action }),
        }
      );

      if (action === 'ball' && data.ball) {
        onBallEmitted?.(data.ball, data.match);
        setMessage(`Ball #${data.ball.seq} bowled & broadcast live.`);
      } else if (action === 'start') {
        setMessage('Auto-simulator started (~3s per delivery).');
        onMatchRefresh?.();
      } else if (action === 'stop') {
        setMessage('Auto-simulator stopped.');
        onMatchRefresh?.();
      }
    } catch (err) {
      setError(err.message || `Action "${action}" failed.`);
    } finally {
      setBusyAction(null);
    }
  };

  const recent = [...balls].reverse().slice(0, 8);
  const isCompleted = selectedMatch?.status === 'completed';

  return (
    <div className="admin-page">
      <div className="home-greeting">
        <div>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <IconShield size={24} style={{ color: 'var(--amber)' }} /> Match Studio
          </h1>
          <p className="page-subtitle">Control live ball emissions & auto-simulation</p>
        </div>
        {selectedMatch && (
          <Link to={`/matches/${selectedMatch.matchId}`} className="btn btn-secondary btn-sm">
            View Live
          </Link>
        )}
      </div>

      {matches.length > 0 && (
        <div className="field">
          <label htmlFor="admin-match-select">Target Match</label>
          <select
            id="admin-match-select"
            className="select"
            value={selectedMatchId}
            onChange={(e) => onSelectMatch(e.target.value)}
          >
            {matches.map((m) => (
              <option key={m.matchId} value={m.matchId}>
                {m.title} — {m.teamA?.shortName} vs {m.teamB?.shortName} ({m.matchId})
              </option>
            ))}
          </select>
        </div>
      )}

      {selectedMatch && (
        <section className="admin-hero">
          <div className="hero-top">
            <span className={`match-status-tag ${selectedMatch.status}`}>
              {selectedMatch.status}
            </span>
            <span className="page-subtitle tabular" style={{ margin: 0 }}>
              Innings {selectedMatch.innings} • Seq #{balls.at(-1)?.seq ?? 0}
            </span>
          </div>

          <div className="admin-score-row">
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <TeamFlag
                shortName={
                  selectedMatch.innings === 2
                    ? selectedMatch.teamB?.shortName
                    : selectedMatch.teamA?.shortName
                }
                size="lg"
                ringed
              />
              <div>
                <div style={{ fontFamily: 'var(--font-display)', fontSize: 22, fontWeight: 800 }}>
                  {selectedMatch.title}
                </div>
                <div className="page-subtitle" style={{ margin: 0 }}>
                  {selectedMatch.teamA?.shortName} vs {selectedMatch.teamB?.shortName}
                </div>
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 38, fontWeight: 800, lineHeight: 0.95 }} className="tabular">
                {selectedMatch.score?.runs ?? 0}/{selectedMatch.score?.wickets ?? 0}
              </div>
              <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.88)', fontWeight: 700, marginTop: 4 }} className="tabular">
                {selectedMatch.score?.overs ?? 0}.{selectedMatch.score?.balls ?? 0} ov
              </div>
            </div>
          </div>
        </section>
      )}

      {error && <div className="alert alert-error">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      <div className="admin-controls-grid">
        <button
          type="button"
          className="btn btn-primary sim-big-btn"
          disabled={Boolean(busyAction) || !selectedMatch || isCompleted}
          onClick={() => trigger('ball')}
        >
          <IconZap size={18} />
          {busyAction === 'ball' ? 'Bowling...' : 'Bowl Next Ball'}
        </button>

        <button
          type="button"
          className="btn btn-secondary sim-big-btn"
          disabled={Boolean(busyAction) || !selectedMatch || isCompleted}
          onClick={() => trigger('start')}
        >
          <IconPlay size={18} />
          {busyAction === 'start' ? 'Starting...' : 'Start Auto-Sim'}
        </button>

        <button
          type="button"
          className="btn btn-danger sim-big-btn"
          disabled={Boolean(busyAction) || !selectedMatch}
          onClick={() => trigger('stop')}
        >
          <IconSquare size={16} />
          {busyAction === 'stop' ? 'Stopping...' : 'Stop'}
        </button>
      </div>

      <section className="comm-card">
        <div className="comm-head">
          <span className="comm-head-title">Recent Emitted Deliveries</span>
          <span className="page-subtitle tabular" style={{ margin: 0 }}>
            {balls.length} total
          </span>
        </div>
        {recent.length === 0 ? (
          <div className="empty-box" style={{ padding: 24 }}>
            <p className="empty-desc">Tap &ldquo;Bowl Next Ball&rdquo; to emit your first delivery.</p>
          </div>
        ) : (
          <div className="comm-list">
            {recent.map((ball) => (
              <div key={ball.seq} className="comm-item">
                <span className="comm-over tabular">#{ball.seq}</span>
                <BallBadge ball={ball} size="sm" />
                <div className="comm-body">
                  <span className="comm-players tabular">
                    {ball.over}.{ball.ballInOver} • {ball.bowler} → {ball.batter}
                  </span>
                  <p className="comm-text" style={{ fontSize: 13 }}>
                    {ball.commentary}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
