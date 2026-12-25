import { Link } from '../router.jsx';
import { getInitials } from '../utils/cricket.js';
import { TeamFlag } from '../components/TeamFlag.jsx';
import { IconTarget, IconTrophy } from '../components/Icons.jsx';

export function LeaderboardPage({
  matches,
  selectedMatchId,
  onSelectMatch,
  leaderboard,
  currentUserId,
}) {
  const first = leaderboard[0];
  const second = leaderboard[1];
  const third = leaderboard[2];

  return (
    <div className="lb-page">
      <div className="home-greeting">
        <div>
          <h1 className="page-title">Leaderboard</h1>
          <p className="page-subtitle">Top match predictors ranked by total points</p>
        </div>
        <Link
          to={`/matches/${selectedMatchId || 'demo'}/predict`}
          className="btn btn-primary btn-sm"
        >
          <IconTarget size={15} /> Predict
        </Link>
      </div>

      {matches.length > 1 && (
        <div className="filter-row">
          {matches.map((m) => (
            <button
              key={m.matchId}
              type="button"
              className={`filter-chip ${selectedMatchId === m.matchId ? 'active' : ''}`}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
              onClick={() => onSelectMatch(m.matchId)}
            >
              <TeamFlag shortName={m.teamA?.shortName} size="sm" />
              {m.teamA?.shortName} vs {m.teamB?.shortName}
              <TeamFlag shortName={m.teamB?.shortName} size="sm" />
            </button>
          ))}
        </div>
      )}

      {leaderboard.length === 0 ? (
        <div className="surface-card empty-box">
          <div className="empty-icon">
            <IconTrophy size={22} />
          </div>
          <p className="empty-title">No rankings yet</p>
          <p className="empty-desc">
            Once an over finishes and predictions are scored, leaders appear on the podium.
          </p>
          <Link
            to={`/matches/${selectedMatchId || 'demo'}/predict`}
            className="btn btn-primary"
          >
            Make Your First Pick
          </Link>
        </div>
      ) : (
        <>
          <section className="podium" aria-label="Top three predictors">
            <div className="podium-slot rank-2">
              {second ? (
                <>
                  <span className="podium-avatar">{getInitials(second.name)}</span>
                  <span className="podium-name">
                    #2 {second.name}
                  </span>
                  <span className="podium-pts tabular">{second.totalPoints}</span>
                </>
              ) : (
                <span className="page-subtitle" style={{ margin: 0 }}>#2 Open</span>
              )}
            </div>

            <div className="podium-slot rank-1">
              <span className="podium-avatar">{getInitials(first.name)}</span>
              <span className="podium-name">#1 {first.name}</span>
              <span className="podium-pts tabular">{first.totalPoints}</span>
            </div>

            <div className="podium-slot rank-3">
              {third ? (
                <>
                  <span className="podium-avatar">{getInitials(third.name)}</span>
                  <span className="podium-name">
                    #3 {third.name}
                  </span>
                  <span className="podium-pts tabular">{third.totalPoints}</span>
                </>
              ) : (
                <span className="page-subtitle" style={{ margin: 0 }}>#3 Open</span>
              )}
            </div>
          </section>

          <section className="lb-table" aria-label="Full rankings">
            {leaderboard.map((entry, idx) => {
              const isMe = currentUserId && entry.userId === currentUserId;
              return (
                <div
                  key={entry.userId}
                  className={`lb-item ${isMe ? 'me' : ''}`}
                >
                  <span className="lb-num tabular">#{idx + 1}</span>
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontWeight: 700,
                        fontSize: 14,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {entry.name} {isMe ? '(You)' : ''}
                    </div>
                    <div className="page-subtitle tabular" style={{ margin: 0, fontSize: 12 }}>
                      {entry.correctCount}/{entry.scoredCount} exact •{' '}
                      {entry.predictionsCount} predictions
                    </div>
                  </div>
                  <span className="lb-score-val tabular">{entry.totalPoints} pts</span>
                </div>
              );
            })}
          </section>
        </>
      )}
    </div>
  );
}
