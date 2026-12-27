import { Link } from '../router.jsx';
import { TrophyHeroArt } from '../components/CricketField.jsx';
import { IconChevronsRight, IconRadio } from '../components/Icons.jsx';

export function WelcomePage() {
  return (
    <div className="welcome-screen">
      <div className="welcome-arc">CRICKET</div>

      <div className="welcome-art">
        <TrophyHeroArt />
      </div>

      <div className="welcome-copy">
        <h1 className="welcome-title">
          From First Ball
          <br />
          to Final Over
        </h1>
        <p className="welcome-desc">
          Experience every boundary, wicket, and AI-powered commentary call live
          as it happens on the pitch.
        </p>

        <Link to="/matches" className="welcome-cta">
          <span className="welcome-cta-icon">
            <IconRadio size={20} />
          </span>
          <span style={{ flex: 1 }}>Get Started</span>
          <IconChevronsRight size={20} style={{ color: 'var(--text-secondary)' }} />
        </Link>
      </div>
    </div>
  );
}
