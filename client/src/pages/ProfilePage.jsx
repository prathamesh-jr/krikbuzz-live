import { Link, useRouter } from '../router.jsx';
import { getInitials } from '../utils/cricket.js';
import {
  IconChevronRight,
  IconLogOut,
  IconMoon,
  IconShield,
  IconSun,
  IconTarget,
  IconTrophy,
} from '../components/Icons.jsx';

export function ProfilePage({
  user,
  predictions,
  activeMatchId,
  theme = 'light',
  onToggleTheme,
  onLogout,
}) {
  const { navigate } = useRouter();

  if (!user) {
    return (
      <div className="profile-page">
        <div className="surface-card empty-box">
          <p className="empty-title">You&apos;re not signed in</p>
          <p className="empty-desc">Sign in to track your predictions and points.</p>
          <Link to="/auth" className="btn btn-primary">
            Sign In / Create Account
          </Link>
        </div>
      </div>
    );
  }

  const totalPoints = predictions.reduce((s, p) => s + (p.pointsAwarded || 0), 0);
  const scoredCount = predictions.filter((p) => p.scored).length;
  const hitCount = predictions.filter((p) => (p.pointsAwarded || 0) > 0).length;

  return (
    <div className="profile-page">
      <section className="profile-hero">
        <span className="profile-avatar">{getInitials(user.name)}</span>
        <h1 className="page-title" style={{ marginTop: 4 }}>{user.name}</h1>
        <p className="page-subtitle" style={{ margin: 0 }}>{user.email}</p>
        <span className={`role-pill ${user.role}`}>{user.role}</span>
      </section>

      <div className="stats-grid">
        <div className="stat-tile">
          <div className="stat-val tabular">{totalPoints}</div>
          <div className="stat-label">Points</div>
        </div>
        <div className="stat-tile">
          <div className="stat-val tabular">{predictions.length}</div>
          <div className="stat-label">Picks</div>
        </div>
        <div className="stat-tile">
          <div className="stat-val tabular">
            {scoredCount > 0 ? `${Math.round((hitCount / scoredCount) * 100)}%` : '—'}
          </div>
          <div className="stat-label">Accuracy</div>
        </div>
      </div>

      <div className="menu-list">
        <Link to={`/matches/${activeMatchId || 'demo'}/predict`} className="menu-item">
          <span className="menu-item-left">
            <IconTarget size={18} style={{ color: 'var(--accent)' }} />
            My Predictions
          </span>
          <IconChevronRight size={18} style={{ color: 'var(--text-muted)' }} />
        </Link>

        <Link to="/leaderboard" className="menu-item">
          <span className="menu-item-left">
            <IconTrophy size={18} style={{ color: 'var(--gold)' }} />
            Leaderboard
          </span>
          <IconChevronRight size={18} style={{ color: 'var(--text-muted)' }} />
        </Link>

        {user.role === 'admin' && (
          <Link to="/admin" className="menu-item">
            <span className="menu-item-left">
              <IconShield size={18} style={{ color: 'var(--amber)' }} />
              Admin Match Studio
            </span>
            <IconChevronRight size={18} style={{ color: 'var(--text-muted)' }} />
          </Link>
        )}

        <button
          type="button"
          className="menu-item menu-item-btn"
          onClick={onToggleTheme}
        >
          <span className="menu-item-left">
            {theme === 'dark' ? (
              <IconSun size={18} style={{ color: 'var(--amber)' }} />
            ) : (
              <IconMoon size={18} style={{ color: 'var(--accent)' }} />
            )}
            Appearance
          </span>
          <span className="theme-chip-label">
            {theme === 'dark' ? 'Dark → Light' : 'Light → Dark'}
          </span>
        </button>
      </div>

      <button
        type="button"
        className="btn btn-danger btn-block"
        onClick={() => {
          onLogout();
          navigate('/matches');
        }}
      >
        <IconLogOut size={17} /> Sign Out
      </button>
    </div>
  );
}
