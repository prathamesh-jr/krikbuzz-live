import { useState } from 'react';
import { apiRequest } from '../api.js';
import { Link } from '../router.jsx';
import { computeTargetOver } from '../utils/cricket.js';
import { TeamFlag } from '../components/TeamFlag.jsx';
import { IconCheck, IconClock, IconLock, IconTarget } from '../components/Icons.jsx';

const BUCKETS = [
  { id: '0-5', hint: 'Tight bowling' },
  { id: '6-10', hint: 'Balanced over' },
  { id: '11-15', hint: 'Big hitting' },
  { id: '16+', hint: 'Carnage!' },
];

export function PredictPage({
  match,
  balls,
  user,
  predictions,
  onPredictionCreated,
}) {
  const [selected, setSelected] = useState('6-10');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  if (!match) {
    return (
      <div className="surface-card empty-box">
        <p className="empty-title">Loading match...</p>
      </div>
    );
  }

  const { targetOver, canPredict } = computeTargetOver(match, balls);
  const alreadyPredicted = predictions.some(
    (p) => p.innings === match.innings && p.over === targetOver
  );

  const totalPoints = predictions.reduce((s, p) => s + (p.pointsAwarded || 0), 0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);

    try {
      const data = await apiRequest(`/api/matches/${match.matchId}/predictions`, {
        method: 'POST',
        body: JSON.stringify({
          innings: match.innings,
          over: targetOver,
          bucket: selected,
        }),
      });
      onPredictionCreated?.(data.prediction);
      setNotice(`Locked "${selected}" runs for Over ${targetOver + 1}!`);
    } catch (err) {
      setError(err.message || 'Could not submit prediction.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="predict-page">
      <div className="predict-hero-card">
        <div className="hero-top">
          <div>
            <h1 className="page-title">Over Predictor</h1>
            <p className="page-subtitle" style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <TeamFlag shortName={match.teamA?.shortName} size="sm" />
              {match.teamA?.shortName} vs
              <TeamFlag shortName={match.teamB?.shortName} size="sm" />
              {match.teamB?.shortName} •{' '}
              <strong style={{ color: '#93c5fd' }}>+10 exact • +3 next</strong>
            </p>
          </div>
          {user && (
            <span className="pts-badge win tabular">{totalPoints} pts</span>
          )}
        </div>

        {!user ? (
          <div className="empty-box" style={{ padding: '16px 8px' }}>
            <div className="empty-icon">
              <IconLock size={20} />
            </div>
            <p className="empty-title">Sign in to play</p>
            <p className="empty-desc">
              Lock in your prediction before the next over begins and climb the leaderboard.
            </p>
            <Link to="/auth" className="btn btn-primary">
              Sign In / Create Account
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="form-stack">
            <div className="hero-top">
              <span className="section-label">
                {canPredict
                  ? `Target: Innings ${match.innings} • Over ${targetOver + 1}`
                  : 'All overs completed'}
              </span>
              <span className="venue-line">
                <IconClock size={13} /> Locks on ball 1
              </span>
            </div>

            <div className="bucket-cards">
              {BUCKETS.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  className={`bucket-card ${selected === b.id ? 'selected' : ''}`}
                  disabled={!canPredict || alreadyPredicted || busy}
                  onClick={() => setSelected(b.id)}
                >
                  <span className="bucket-range tabular">{b.id}</span>
                  <span className="bucket-hint">runs • {b.hint}</span>
                </button>
              ))}
            </div>

            {error && <div className="alert alert-error">{error}</div>}
            {notice && <div className="alert alert-success">{notice}</div>}

            <button
              type="submit"
              className="btn btn-primary btn-block"
              disabled={!canPredict || alreadyPredicted || busy}
            >
              {alreadyPredicted ? (
                <>
                  <IconCheck size={17} /> Over {targetOver + 1} Locked In
                </>
              ) : !canPredict ? (
                'Predictions Closed'
              ) : busy ? (
                'Submitting...'
              ) : (
                <>
                  <IconTarget size={17} /> Lock In {selected} Runs
                </>
              )}
            </button>
          </form>
        )}
      </div>

      {user && (
        <section>
          <div className="section-head">
            <span className="section-label">Your Picks ({predictions.length})</span>
          </div>

          {predictions.length === 0 ? (
            <div className="surface-card empty-box">
              <p className="empty-desc">
                No predictions placed for this match yet. Pick a bucket above!
              </p>
            </div>
          ) : (
            <div className="pred-history">
              {[...predictions].reverse().map((p) => {
                const cls = !p.scored
                  ? 'pending'
                  : p.pointsAwarded === 10
                    ? 'win'
                    : p.pointsAwarded === 3
                      ? 'pending'
                      : 'loss';
                const txt = !p.scored
                  ? 'Pending'
                  : p.pointsAwarded === 10
                    ? '+10 pts'
                    : p.pointsAwarded === 3
                      ? '+3 pts (close)'
                      : '0 pts';

                return (
                  <div key={`${p.innings}-${p.over}`} className="pred-card">
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 15 }} className="tabular">
                        Innings {p.innings} • Over {p.over + 1}
                      </div>
                      <div className="page-subtitle tabular" style={{ marginTop: 2 }}>
                        Picked <strong style={{ color: 'var(--text)' }}>{p.bucket}</strong>{' '}
                        {p.scored ? `• Actual: ${p.actualRuns} runs` : '• Awaiting over end'}
                      </div>
                    </div>
                    <span className={`pts-badge ${cls} tabular`}>{txt}</span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
