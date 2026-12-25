import { useState } from 'react';
import { Link, useRouter } from '../router.jsx';
import { getInitials } from '../utils/cricket.js';
import { TeamFlag } from '../components/TeamFlag.jsx';
import {
  IconChat,
  IconChevronsRight,
  IconGrid,
  IconMenu,
  IconRadio,
  IconSearch,
  IconSliders,
  IconStar,
  IconTarget,
  IconTrophy,
} from '../components/Icons.jsx';

const FILTERS = ['all', 'live', 'upcoming', 'completed'];

export function HomePage({
  matches,
  loading,
  error,
  user,
  favorites,
  onToggleFavorite,
}) {
  const { navigate } = useRouter();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [showFilters, setShowFilters] = useState(false);

  const featured =
    matches.find((m) => m.status === 'live') ||
    matches.find((m) => m.matchId === 'demo') ||
    matches[0] ||
    null;

  const filtered = matches.filter((m) => {
    if (filter !== 'all' && m.status !== filter) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      m.title?.toLowerCase().includes(q) ||
      m.teamA?.name?.toLowerCase().includes(q) ||
      m.teamB?.name?.toLowerCase().includes(q) ||
      m.teamA?.shortName?.toLowerCase().includes(q) ||
      m.teamB?.shortName?.toLowerCase().includes(q)
    );
  });

  const featuredLeftScore =
    featured?.innings === 2
      ? featured.target
        ? featured.target - 1
        : '-'
      : `${featured?.score?.runs ?? 0}/${featured?.score?.wickets ?? 0}`;
  const featuredRightScore =
    featured?.innings === 2
      ? `${featured?.score?.runs ?? 0}/${featured?.score?.wickets ?? 0}`
      : '0';

  return (
    <div className="home-stack">
      {/* Greeting Header matching middle reference screen */}
      <div className="greeting-row">
        <div className="greeting-user">
          <span className="greeting-avatar">
            {user ? getInitials(user.name) : 'KB'}
          </span>
          <div>
            <div className="greeting-hi">Welcome back!</div>
            <div className="greeting-name">{user ? user.name : 'Cricket Fan'}</div>
          </div>
        </div>
        <button
          type="button"
          className="icon-btn"
          aria-label="Open profile or welcome"
          onClick={() => navigate(user ? '/profile' : '/welcome')}
        >
          <IconMenu size={19} />
        </button>
      </div>

      {/* Search Bar + Filter Icons */}
      <div className="search-row">
        <div className="search-box">
          <IconSearch size={16} />
          <input
            type="text"
            className="search-input"
            placeholder="Search by matches or teams..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <button
          type="button"
          className="icon-btn"
          aria-label="Toggle status filters"
          onClick={() => setShowFilters((s) => !s)}
        >
          <IconSliders size={17} />
        </button>
        <Link
          to={user?.role === 'admin' ? '/admin' : '/leaderboard'}
          className="icon-btn"
          aria-label="Quick menu"
        >
          <IconGrid size={17} />
        </Link>
      </div>

      {showFilters && (
        <div className="filter-row">
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              className={`filter-chip ${filter === f ? 'active' : ''}`}
              onClick={() => setFilter(f)}
            >
              {f[0].toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>
      )}

      {error && <div className="alert alert-error">{error}</div>}

      {/* Featured Sapphire Hero Match Card */}
      <section>
        <div className="section-head" style={{ marginBottom: 10 }}>
          <h2 className="section-heading">
            {featured?.status === 'live' ? 'Live Now' : 'Upcoming'}
          </h2>
          {featured && (
            <Link to={`/matches/${featured.matchId}`} className="section-more">
              <IconChevronsRight size={18} />
            </Link>
          )}
        </div>

        {featured ? (
          <div className="sapphire-hero">
            <div className="sapphire-hero-series">{featured.title}</div>
            <div className="sapphire-hero-meta tabular">
              Match: {featured.matchId.toUpperCase()} • {featured.oversLimit} Overs • Inn{' '}
              {featured.innings}
            </div>

            <div className="sapphire-matchup">
              <div className="sapphire-team">
                <TeamFlag shortName={featured.teamA?.shortName} size="xl" ringed />
                <span className="sapphire-team-name">{featured.teamA?.name}</span>
              </div>

              <div className="sapphire-score-box">
                <div className="sapphire-score tabular">
                  {featuredLeftScore}
                  <span style={{ opacity: 0.45, margin: '0 4px' }}>:</span>
                  {featuredRightScore}
                </div>
                <div className="sapphire-overs tabular">
                  {featured.status === 'live'
                    ? `LIVE • ${featured.score?.overs ?? 0}.${featured.score?.balls ?? 0} ov`
                    : featured.status.toUpperCase()}
                </div>
              </div>

              <div className="sapphire-team">
                <TeamFlag shortName={featured.teamB?.shortName} size="xl" ringed />
                <span className="sapphire-team-name">{featured.teamB?.name}</span>
              </div>
            </div>

            <div className="sapphire-actions">
              <div className="sapphire-pill-pair">
                <Link
                  to={`/matches/${featured.matchId}`}
                  className="sapphire-pill-btn"
                >
                  <IconRadio size={14} /> Live
                </Link>
                <Link
                  to={`/matches/${featured.matchId}/predict`}
                  className="sapphire-pill-btn"
                >
                  <IconTarget size={14} /> Predict
                </Link>
              </div>
              <div className="sapphire-pill-pair">
                <Link
                  to={`/matches/${featured.matchId}/chat`}
                  className="sapphire-pill-btn"
                >
                  <IconChat size={14} /> Chat
                </Link>
                <Link to="/leaderboard" className="sapphire-pill-btn">
                  <IconTrophy size={14} /> Ranks
                </Link>
              </div>
            </div>
          </div>
        ) : loading ? (
          <div className="surface-card empty-box">
            <p className="empty-desc">Loading matches...</p>
          </div>
        ) : (
          <div className="surface-card empty-box">
            <p className="empty-title">No matches available</p>
            <p className="empty-desc">Start the server on port 5000 and refresh.</p>
          </div>
        )}
      </section>

      {/* Fixture List matching middle reference screen */}
      <section>
        <div className="section-head" style={{ marginBottom: 10 }}>
          <h2 className="section-heading">
            International T20 <small>Series</small>
          </h2>
          <Link to="/leaderboard" className="section-more">
            <IconChevronsRight size={18} />
          </Link>
        </div>

        {filtered.length === 0 ? (
          <div className="surface-card empty-box">
            <p className="empty-desc">No matches match your filter.</p>
          </div>
        ) : (
          <div className="fixture-list">
            {filtered.map((m) => {
              const starred = favorites.includes(m.matchId);
              const scoreA =
                m.innings === 2
                  ? m.target
                    ? m.target - 1
                    : '-'
                  : `${m.score?.runs ?? 0}/${m.score?.wickets ?? 0}`;
              const scoreB =
                m.innings === 2 ? `${m.score?.runs ?? 0}/${m.score?.wickets ?? 0}` : '-';

              return (
                <div key={m.matchId} className="fixture-row">
                  <Link to={`/matches/${m.matchId}`} className="fixture-time">
                    <span>{m.status === 'live' ? 'LIVE' : 'Today'}</span>
                    <strong className="tabular">
                      {m.score?.overs ?? 0}.{m.score?.balls ?? 0} ov
                    </strong>
                  </Link>

                  <Link to={`/matches/${m.matchId}`} className="fixture-teams">
                    <div className="fixture-team-line">
                      <span className="fixture-team-info">
                        <TeamFlag shortName={m.teamA?.shortName} size="sm" />
                        <span>{m.teamA?.name}</span>
                      </span>
                      <span className="fixture-score tabular">{scoreA}</span>
                    </div>
                    <div className="fixture-team-line">
                      <span className="fixture-team-info">
                        <TeamFlag shortName={m.teamB?.shortName} size="sm" />
                        <span>{m.teamB?.name}</span>
                      </span>
                      <span className="fixture-score tabular">{scoreB}</span>
                    </div>
                  </Link>

                  <button
                    type="button"
                    className={`icon-btn ${starred ? 'starred' : ''}`}
                    aria-label={starred ? 'Unstar match' : 'Star match'}
                    onClick={() => onToggleFavorite?.(m.matchId)}
                  >
                    <IconStar size={17} filled={starred} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
