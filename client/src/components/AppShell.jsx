import { Link, useRouter } from '../router.jsx';
import { getInitials } from '../utils/cricket.js';
import { TeamFlag } from './TeamFlag.jsx';
import {
  IconBack,
  IconHome,
  IconMoon,
  IconRadio,
  IconShield,
  IconStar,
  IconSun,
  IconTarget,
  IconTrophy,
  IconUser,
  IconWifiOff,
} from './Icons.jsx';

export function AppShell({
  route,
  activeMatch,
  activeMatchId,
  pageTitle,
  pageSub,
  backTo,
  wsStatus,
  user,
  theme = 'light',
  onToggleTheme,
  isFavorite,
  onToggleFavorite,
  isOnline = true,
  children,
  noBottomPad = false,
}) {
  const { navigate } = useRouter();

  // Welcome screen is full-bleed with no chrome (left reference screen)
  if (route.name === 'welcome') {
    return <main className="app-shell">{children}</main>;
  }

  const liveHref = `/matches/${activeMatchId || 'demo'}`;
  const predictHref = `/matches/${activeMatchId || 'demo'}/predict`;

  const isHome = route.name === 'home';
  const isMatch = route.name === 'match';
  const isPredict = route.name === 'predict';
  const isChat = route.name === 'chat';
  const isLb = route.name === 'leaderboard';
  const isAdmin = route.name === 'admin';
  const isProfile = route.name === 'profile' || route.name === 'auth';

  const statusLabel =
    wsStatus === 'live'
      ? 'Live'
      : wsStatus === 'connecting'
        ? 'Sync'
        : wsStatus === 'reconnecting'
          ? 'Retry'
          : 'Idle';

  const leftScore =
    activeMatch?.innings === 2
      ? activeMatch?.target
        ? activeMatch.target - 1
        : '-'
      : `${activeMatch?.score?.runs ?? 0}/${activeMatch?.score?.wickets ?? 0}`;
  const rightScore =
    activeMatch?.innings === 2
      ? `${activeMatch?.score?.runs ?? 0}/${activeMatch?.score?.wickets ?? 0}`
      : '—';

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <header className="top-bar">
        <div className="top-bar-left">
          {backTo ? (
            <button
              type="button"
              className="icon-btn"
              aria-label="Go back"
              onClick={() => navigate(backTo)}
            >
              <IconBack size={20} />
            </button>
          ) : (
            <Link to="/matches" className="brand-link">
              <span className="brand-badge">KB</span>
              <span className="brand-wordmark">
                <span className="brand-name">Krikbuzz</span>
                <span className="brand-tag">Live Center</span>
              </span>
            </Link>
          )}
          {backTo && !isMatch && (
            <div className="top-bar-title">
              <span className="top-bar-heading">{pageTitle}</span>
              {pageSub && <span className="top-bar-sub">{pageSub}</span>}
            </div>
          )}
        </div>

        {/* Centered match score pill on Match Center (right reference screen) */}
        {isMatch && activeMatch && (
          <div className="top-bar-center">
            <div className="header-score-pill">
              <TeamFlag shortName={activeMatch.teamA?.shortName} size="sm" />
              <span className="header-score-text tabular">
                {leftScore}
                <span className="header-score-colon">:</span>
                {rightScore}
              </span>
              <TeamFlag shortName={activeMatch.teamB?.shortName} size="sm" />
            </div>
          </div>
        )}

        <nav className="desktop-nav" aria-label="Primary navigation">
          <Link to="/matches" className={`desktop-nav-link ${isHome ? 'active' : ''}`}>
            <IconHome size={16} /> Matches
          </Link>
          <Link
            to={liveHref}
            className={`desktop-nav-link ${isMatch || isChat ? 'active' : ''}`}
          >
            <IconRadio size={16} /> Live
          </Link>
          <Link
            to={predictHref}
            className={`desktop-nav-link ${isPredict ? 'active' : ''}`}
          >
            <IconTarget size={16} /> Predict
          </Link>
          <Link
            to="/leaderboard"
            className={`desktop-nav-link ${isLb ? 'active' : ''}`}
          >
            <IconTrophy size={16} /> Ranks
          </Link>
          {user?.role === 'admin' && (
            <Link
              to="/admin"
              className={`desktop-nav-link ${isAdmin ? 'active' : ''}`}
            >
              <IconShield size={16} /> Admin
            </Link>
          )}
        </nav>

        <div className="top-bar-right">
          <button
            type="button"
            className="icon-btn theme-toggle-btn"
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
            onClick={onToggleTheme}
          >
            {theme === 'dark' ? <IconSun size={18} /> : <IconMoon size={18} />}
          </button>

          {isMatch && activeMatch ? (
            <button
              type="button"
              className={`icon-btn ${isFavorite ? 'starred' : ''}`}
              aria-label={isFavorite ? 'Remove favorite' : 'Favorite match'}
              onClick={() => onToggleFavorite?.(activeMatch.matchId)}
            >
              <IconStar size={18} filled={isFavorite} />
            </button>
          ) : (
            <>
              {activeMatchId && (isChat || isPredict || isAdmin) && (
                <span className={`stream-pill ${wsStatus}`}>
                  <span className="stream-dot" />
                  {statusLabel}
                </span>
              )}
              {user ? (
                <Link to="/profile" className="user-chip" aria-label="Open profile">
                  <span className="user-chip-avatar">{getInitials(user.name)}</span>
                  <span className="user-chip-name">{user.name}</span>
                </Link>
              ) : (
                route.name !== 'auth' && (
                  <Link to="/auth" className="btn btn-primary btn-sm">
                    Sign In
                  </Link>
                )
              )}
            </>
          )}
        </div>
      </header>

      <main
        id="main-content"
        className={`page-container ${noBottomPad ? 'no-bottom-pad' : ''}`}
        tabIndex={-1}
      >
        {!isOnline && (
          <div className="offline-banner" role="status" aria-live="polite">
            <IconWifiOff size={15} />
            <span>Offline mode — showing your cached scorecard</span>
          </div>
        )}
        {children}
      </main>

      <nav className="bottom-nav" aria-label="Mobile navigation">
        <Link to="/matches" className={`bottom-nav-item ${isHome ? 'active' : ''}`}>
          <IconHome size={20} />
          <span>Watch</span>
        </Link>
        <Link
          to={liveHref}
          className={`bottom-nav-item ${isMatch || isChat ? 'active' : ''}`}
        >
          <IconRadio size={20} />
          <span>Scores</span>
        </Link>
        <Link
          to={predictHref}
          className={`bottom-nav-item ${isPredict ? 'active' : ''}`}
        >
          <IconTarget size={20} />
          <span>Predict</span>
        </Link>
        <Link
          to="/leaderboard"
          className={`bottom-nav-item ${isLb ? 'active' : ''}`}
        >
          <IconTrophy size={20} />
          <span>Ranks</span>
        </Link>
        <Link
          to={user ? '/profile' : '/auth'}
          className={`bottom-nav-item ${isProfile || isAdmin ? 'active' : ''}`}
        >
          <IconUser size={20} />
          <span>{user ? 'Profile' : 'Sign In'}</span>
        </Link>
      </nav>
    </div>
  );
}
