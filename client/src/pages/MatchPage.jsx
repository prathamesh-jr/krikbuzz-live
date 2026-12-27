import { useEffect, useState } from 'react';
import { Link } from '../router.jsx';
import { TeamFlag } from '../components/TeamFlag.jsx';
import { BallBadge } from '../components/BallBadge.jsx';
import {
  CricketFieldLineup,
  StadiumBlueprint,
} from '../components/CricketField.jsx';
import { AskMatchPanel } from '../components/AskMatchPanel.jsx';
import { getBallBadge } from '../utils/cricket.js';
import {
  IconBell,
  IconChat,
  IconChevronRight,
  IconShield,
  IconSparkles,
  IconTarget,
  IconTrophy,
} from '../components/Icons.jsx';

export function MatchPage({
  match,
  loading,
  error,
  balls,
  leaderboard,
  chatMessages,
  user,
  alertsEnabled,
  onToggleAlerts,
}) {
  const [tab, setTab] = useState('live');
  const [lineupTeam, setLineupTeam] = useState('A');
  const [flash, setFlash] = useState(null);
  const [alertNotice, setAlertNotice] = useState('');

  const latestBall = balls.length > 0 ? balls[balls.length - 1] : null;

  useEffect(() => {
    if (!latestBall) return undefined;
    const badge = getBallBadge(latestBall);
    if (!badge.headline) return undefined;

    setFlash({ key: latestBall.seq, text: badge.headline, variant: badge.variant });
    const t = setTimeout(() => setFlash(null), 2400);
    return () => clearTimeout(t);
  }, [latestBall?.seq]);

  if (!match) {
    return (
      <div className="surface-card empty-box" role={error ? 'alert' : 'status'}>
        <p className="empty-title">
          {loading ? 'Loading match...' : error ? 'Unable to load match' : 'Match not found'}
        </p>
        <p className="empty-desc">
          {error || (loading ? 'Connecting to the live center...' : 'This match ID does not exist.')}
        </p>
        {!loading && (
          <Link to="/matches" className="btn btn-primary btn-sm">
            Back to Matches
          </Link>
        )}
      </div>
    );
  }

  const runs = match.score?.runs ?? 0;
  const wickets = match.score?.wickets ?? 0;
  const overs = match.score?.overs ?? 0;
  const ballsInOver = match.score?.balls ?? 0;
  const legalBalls = match.legalBalls ?? overs * 6 + ballsInOver;
  const maxBalls = (match.oversLimit ?? 20) * 6;
  const pct = Math.min(100, Math.round((legalBalls / maxBalls) * 100));
  const crr = legalBalls > 0 ? ((runs * 6) / legalBalls).toFixed(2) : '0.00';

  const fours = balls.filter((b) => b.runs === 4).length;
  const sixes = balls.filter((b) => b.runs === 6).length;
  const wkts = balls.filter((b) => b.isWicket).length;
  const extras = balls.reduce((s, b) => s + (b.extras?.runs || 0), 0);

  const recentBalls = balls.slice(-8);
  const commentary = [...balls].reverse();
  const topThree = leaderboard.slice(0, 3);
  const latestChat = chatMessages.slice(-3);

  const activeLineup = lineupTeam === 'B' ? match.teamB : match.teamA;

  return (
    <div className="match-layout">
      <div className="side-panel-stack">
        {/* Framed Stadium Venue Card matching right reference screen */}
        <StadiumBlueprint
          venue={match.venue || match.title}
          oversLimit={match.oversLimit}
          target={match.target}
        />

        {flash && (
          <span
            key={flash.key}
            className={`event-toast ${flash.variant}`}
            role="status"
            aria-live="polite"
          >
            {flash.text}
          </span>
        )}

        {/* Underline Tabs (Info | Summary | Report | Stats style) */}
        <div className="underline-tabs" role="tablist" aria-label="Match views">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'live'}
            className={`underline-tab ${tab === 'live' ? 'active' : ''}`}
            onClick={() => setTab('live')}
          >
            Live Feed
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'ask'}
            className={`underline-tab ${tab === 'ask' ? 'active' : ''}`}
            onClick={() => setTab('ask')}
          >
            Ask AI
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'lineups'}
            className={`underline-tab ${tab === 'lineups' ? 'active' : ''}`}
            onClick={() => setTab('lineups')}
          >
            Line-Ups
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'stats'}
            className={`underline-tab ${tab === 'stats' ? 'active' : ''}`}
            onClick={() => setTab('stats')}
          >
            Stats
          </button>
        </div>

        <div className="match-action-row">
          <Link to={`/matches/${match.matchId}/predict`} className="action-pill-link">
            <IconTarget size={15} /> Predict
          </Link>
          <Link to={`/matches/${match.matchId}/chat`} className="action-pill-link">
            <IconChat size={15} /> Fan Chat
          </Link>
          <button
            type="button"
            className={`action-pill-link ${alertsEnabled ? 'alerts-on' : ''}`}
            aria-pressed={alertsEnabled}
            onClick={async () => {
              const res = await onToggleAlerts?.();
              if (!res) return;
              if (res.enabled) {
                setAlertNotice('Wicket push notifications enabled!');
              } else if (res.ok) {
                setAlertNotice('Wicket alerts turned off.');
              } else if (res.permission === 'denied') {
                setAlertNotice('Notifications blocked in browser settings.');
              } else {
                setAlertNotice('Notifications are not supported in this browser.');
              }
              setTimeout(() => setAlertNotice(''), 3200);
            }}
          >
            <IconBell size={15} /> {alertsEnabled ? 'Alerts On' : 'Wicket Alerts'}
          </button>
        </div>

        {alertNotice && (
          <div className="alert alert-success" role="status" aria-live="polite">
            {alertNotice}
          </div>
        )}

        {/* G2: AI Innings Summary Card with 3 highlights */}
        {Array.isArray(match.inningsSummaries) && match.inningsSummaries.length > 0 && (
          <section className="innings-summary-stack" aria-label="AI innings summaries">
            {match.inningsSummaries.map((item) => (
              <article key={item.innings} className="innings-summary-card">
                <div className="hero-top">
                  <span className="comm-head-title summary-title">
                    <IconSparkles size={14} /> Innings {item.innings} AI Summary
                  </span>
                  <span className="pts-badge win tabular" style={{ fontSize: 11, padding: '3px 9px' }}>
                    {item.runs}/{item.wickets} ({item.overs} ov)
                  </span>
                </div>
                <p className="summary-lead">{item.summary}</p>
                {Array.isArray(item.highlights) && item.highlights.length > 0 && (
                  <ol className="highlight-list">
                    {item.highlights.slice(0, 3).map((hl, i) => (
                      <li key={i} className="highlight-item">
                        <span className="highlight-num">{i + 1}</span>
                        <span>{hl}</span>
                      </li>
                    ))}
                  </ol>
                )}
              </article>
            ))}
          </section>
        )}

        {user?.role === 'admin' && (
          <div className="admin-strip">
            <span className="admin-strip-title">
              <IconShield size={16} /> Admin Match Studio
            </span>
            <Link to="/admin" className="btn btn-secondary btn-sm">
              Simulate <IconChevronRight size={14} />
            </Link>
          </div>
        )}

        {tab === 'live' && (
          <>
            <div className="sb-recent-row">
              <span className="section-label" style={{ fontSize: 10, marginRight: 4 }}>
                Recent
              </span>
              {recentBalls.length === 0 ? (
                <span className="page-subtitle" style={{ margin: 0 }}>
                  Waiting for first delivery...
                </span>
              ) : (
                recentBalls.map((b) => <BallBadge key={b.seq} ball={b} size="sm" />)
              )}
            </div>

            <section className="comm-card" aria-label="AI ball-by-ball commentary">
              <div className="comm-head">
                <span className="comm-head-title">
                  <IconSparkles size={15} /> AI Commentary
                </span>
                <span className="page-subtitle tabular" style={{ margin: 0 }}>
                  {overs}.{ballsInOver} ov • CRR {crr}
                </span>
              </div>

              {commentary.length === 0 ? (
                <div className="empty-box">
                  <p className="empty-title">Match hasn&apos;t started yet</p>
                  <p className="empty-desc">
                    Live Gemini ball-by-ball commentary will stream here automatically.
                  </p>
                </div>
              ) : (
                <div className="comm-list">
                  {commentary.map((ball) => {
                    const isBoundary = ball.runs === 4 || ball.runs === 6;
                    return (
                      <article
                        key={ball.seq}
                        className={`comm-item ${ball.isWicket ? 'wicket-row' : isBoundary ? 'highlight' : ''}`}
                      >
                        <span className="comm-over tabular">
                          {ball.over}.{ball.ballInOver}
                        </span>
                        <BallBadge ball={ball} />
                        <div className="comm-body">
                          <span className="comm-players">
                            <strong>{ball.bowler}</strong> to{' '}
                            <strong>{ball.batter}</strong>
                            {ball.isWicket && ball.wicketType
                              ? ` • ${ball.wicketType}`
                              : ''}
                          </span>
                          <p className="comm-text">{ball.commentary}</p>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}

        {tab === 'ask' && <AskMatchPanel matchId={match.matchId} />}

        {tab === 'lineups' && (
          <section className="side-panel-stack">
            <div className="section-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <TeamFlag shortName={activeLineup?.shortName} size="sm" />
                <select
                  className="select"
                  style={{ minHeight: 38, width: 'auto', minWidth: 160 }}
                  aria-label="Select team lineup"
                  value={lineupTeam}
                  onChange={(e) => setLineupTeam(e.target.value)}
                >
                  <option value="A">{match.teamA?.name}</option>
                  <option value="B">{match.teamB?.name}</option>
                </select>
              </div>
              <span className="page-subtitle" style={{ margin: 0 }}>
                Playing XI View
              </span>
            </div>

            <CricketFieldLineup
              teamShort={activeLineup?.shortName}
              teamName={activeLineup?.name}
            />
          </section>
        )}

        {tab === 'stats' && (
          <section className="side-panel-stack">
            <div className="surface-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="hero-top">
                <span className="section-label">Innings Progress</span>
                <span className="tabular" style={{ fontWeight: 700, fontSize: 12 }}>
                  {overs}.{ballsInOver} / {match.oversLimit} ov ({pct}%)
                </span>
              </div>
              <div className="progress-track">
                <div className="progress-fill" style={{ width: `${pct}%` }} />
              </div>
              <div className="sb-meta-strip tabular">
                <span>
                  Score: <strong>{runs}/{wickets}</strong>
                </span>
                <span>
                  CRR: <strong>{crr}</strong>
                </span>
                <span>
                  Balls Left: <strong>{Math.max(0, maxBalls - legalBalls)}</strong>
                </span>
              </div>
            </div>

            <div className="stats-row-grid">
              <div className="stat-mini-card">
                <span className="stat-mini-val tabular">{fours}</span>
                <span className="stat-mini-label">Fours</span>
              </div>
              <div className="stat-mini-card">
                <span className="stat-mini-val tabular">{sixes}</span>
                <span className="stat-mini-label">Sixes</span>
              </div>
              <div className="stat-mini-card">
                <span className="stat-mini-val tabular">{wkts}</span>
                <span className="stat-mini-label">Wickets</span>
              </div>
              <div className="stat-mini-card">
                <span className="stat-mini-val tabular">{extras}</span>
                <span className="stat-mini-label">Extras</span>
              </div>
            </div>
          </section>
        )}
      </div>

      {/* Right column widgets on desktop */}
      <aside className="side-panel-stack">
        <section className="comm-card">
          <div className="comm-head">
            <span className="comm-head-title">
              <IconTrophy size={15} /> Top Predictors
            </span>
            <Link to="/leaderboard" className="open-cta" style={{ fontSize: 12 }}>
              All <IconChevronRight size={14} />
            </Link>
          </div>
          {topThree.length === 0 ? (
            <div className="empty-box" style={{ padding: '22px 16px' }}>
              <p className="empty-desc">No scores yet. Make the first pick!</p>
              <Link
                to={`/matches/${match.matchId}/predict`}
                className="btn btn-primary btn-sm"
              >
                Predict Over
              </Link>
            </div>
          ) : (
            <div className="lb-table" style={{ border: 'none', borderRadius: 0 }}>
              {topThree.map((entry, idx) => (
                <div key={entry.userId} className="lb-item">
                  <span className="lb-num">#{idx + 1}</span>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 13 }}>{entry.name}</div>
                    <div
                      className="page-subtitle tabular"
                      style={{ margin: 0, fontSize: 11 }}
                    >
                      {entry.correctCount}/{entry.scoredCount} hits
                    </div>
                  </div>
                  <span className="lb-score-val tabular">{entry.totalPoints}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="comm-card">
          <div className="comm-head">
            <span className="comm-head-title">
              <IconChat size={15} /> Fan Chat
            </span>
            <Link
              to={`/matches/${match.matchId}/chat`}
              className="open-cta"
              style={{ fontSize: 12 }}
            >
              Open <IconChevronRight size={14} />
            </Link>
          </div>
          <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {latestChat.length === 0 ? (
              <p className="page-subtitle" style={{ margin: 0, textAlign: 'center' }}>
                Quiet in the stands — say hello!
              </p>
            ) : (
              latestChat.map((m, idx) => (
                <div
                  key={m._id || idx}
                  style={{
                    padding: '8px 10px',
                    borderRadius: 10,
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent)' }}>
                    {m.username}
                  </div>
                  <div style={{ fontSize: 13, marginTop: 2 }}>{m.text}</div>
                </div>
              ))
            )}
            <Link
              to={`/matches/${match.matchId}/chat`}
              className="btn btn-secondary btn-sm btn-block"
            >
              Join Conversation
            </Link>
          </div>
        </section>
      </aside>
    </div>
  );
}
