import { getTeamTheme } from '../utils/cricket.js';

function FlagGraphic({ code }) {
  switch (code) {
    case 'IND':
      return (
        <>
          <rect width="36" height="12" y="0" fill="#FF9933" />
          <rect width="36" height="12" y="12" fill="#FFFFFF" />
          <rect width="36" height="12" y="24" fill="#138808" />
          <circle cx="18" cy="18" r="4.2" fill="none" stroke="#000080" strokeWidth="1.2" />
          <circle cx="18" cy="18" r="1.2" fill="#000080" />
        </>
      );
    case 'AUS':
      return (
        <>
          <rect width="36" height="36" fill="#00008B" />
          <rect x="0" y="0" width="18" height="18" fill="#012169" />
          <path d="M0 0 L18 18 M18 0 L0 18" stroke="#FFFFFF" strokeWidth="3.2" />
          <path d="M0 0 L18 18 M18 0 L0 18" stroke="#C8102E" strokeWidth="1.5" />
          <path d="M9 0 V18 M0 9 H18" stroke="#FFFFFF" strokeWidth="4.2" />
          <path d="M9 0 V18 M0 9 H18" stroke="#C8102E" strokeWidth="2.2" />
          <circle cx="27" cy="10" r="1.5" fill="#FFFFFF" />
          <circle cx="30" cy="17" r="1.4" fill="#FFFFFF" />
          <circle cx="25" cy="21" r="1.4" fill="#FFFFFF" />
          <circle cx="28" cy="27" r="1.7" fill="#FFFFFF" />
          <circle cx="10" cy="27" r="2.2" fill="#FFFFFF" />
        </>
      );
    case 'ENG':
      return (
        <>
          <rect width="36" height="36" fill="#FFFFFF" />
          <rect x="14.5" y="0" width="7" height="36" fill="#CE1124" />
          <rect x="0" y="14.5" width="36" height="7" fill="#CE1124" />
        </>
      );
    case 'PAK':
      return (
        <>
          <rect width="36" height="36" fill="#01411C" />
          <rect width="9" height="36" x="0" fill="#FFFFFF" />
          <circle cx="23" cy="18" r="7.5" fill="#FFFFFF" />
          <circle cx="25.5" cy="16.2" r="6.6" fill="#01411C" />
          <polygon points="27,13 28,15.5 30.5,15.5 28.5,17 29.2,19.4 27,17.8 24.8,19.4 25.5,17 23.5,15.5 26,15.5" fill="#FFFFFF" />
        </>
      );
    case 'SA':
      return (
        <>
          <rect width="36" height="18" y="0" fill="#E03C31" />
          <rect width="36" height="18" y="18" fill="#001489" />
          <path d="M0 0 L18 18 L0 36 Z" fill="#000000" />
          <path d="M0 0 L18 18 H36" fill="none" stroke="#FFFFFF" strokeWidth="8.5" />
          <path d="M0 36 L18 18" fill="none" stroke="#FFFFFF" strokeWidth="8.5" />
          <path d="M0 0 L18 18 H36 M0 36 L18 18" fill="none" stroke="#007749" strokeWidth="5.2" />
          <path d="M0 3.5 L14.5 18 L0 32.5" fill="none" stroke="#FFB81C" strokeWidth="2.2" />
        </>
      );
    case 'NZ':
      return (
        <>
          <rect width="36" height="36" fill="#00247D" />
          <rect x="0" y="0" width="18" height="18" fill="#012169" />
          <path d="M0 0 L18 18 M18 0 L0 18" stroke="#FFFFFF" strokeWidth="3.2" />
          <path d="M0 0 L18 18 M18 0 L0 18" stroke="#C8102E" strokeWidth="1.5" />
          <path d="M9 0 V18 M0 9 H18" stroke="#FFFFFF" strokeWidth="4.2" />
          <path d="M9 0 V18 M0 9 H18" stroke="#C8102E" strokeWidth="2.2" />
          <circle cx="27" cy="9" r="1.9" fill="#CC142B" stroke="#FFFFFF" strokeWidth="0.9" />
          <circle cx="31" cy="17" r="1.9" fill="#CC142B" stroke="#FFFFFF" strokeWidth="0.9" />
          <circle cx="24" cy="18" r="1.9" fill="#CC142B" stroke="#FFFFFF" strokeWidth="0.9" />
          <circle cx="27.5" cy="27" r="2.1" fill="#CC142B" stroke="#FFFFFF" strokeWidth="0.9" />
        </>
      );
    case 'SL':
      return (
        <>
          <rect width="36" height="36" fill="#FFBE29" />
          <rect x="2" y="2" width="6" height="32" fill="#00534E" />
          <rect x="8" y="2" width="6" height="32" fill="#EB7400" />
          <rect x="16" y="3" width="17" height="30" fill="#8D153A" />
          <circle cx="24.5" cy="18" r="5" fill="#FFBE29" />
        </>
      );
    case 'BAN':
      return (
        <>
          <rect width="36" height="36" fill="#006A4E" />
          <circle cx="16.5" cy="18" r="8" fill="#F42A41" />
        </>
      );
    case 'AFG':
      return (
        <>
          <rect width="12" height="36" x="0" fill="#000000" />
          <rect width="12" height="36" x="12" fill="#D32011" />
          <rect width="12" height="36" x="24" fill="#007A36" />
          <circle cx="18" cy="18" r="4.5" fill="none" stroke="#FFFFFF" strokeWidth="1.2" />
        </>
      );
    case 'IRE':
      return (
        <>
          <rect width="12" height="36" x="0" fill="#169B62" />
          <rect width="12" height="36" x="12" fill="#FFFFFF" />
          <rect width="12" height="36" x="24" fill="#FF883E" />
        </>
      );
    case 'NED':
      return (
        <>
          <rect width="36" height="12" y="0" fill="#AE1C28" />
          <rect width="36" height="12" y="12" fill="#FFFFFF" />
          <rect width="36" height="12" y="24" fill="#21468B" />
        </>
      );
    case 'WI':
      return (
        <>
          <rect width="36" height="36" fill="#7B0041" />
          <circle cx="18" cy="24" r="6" fill="#F59E0B" />
          <path d="M18 8 L14 20 H22 Z" fill="#16A34A" />
        </>
      );
    default:
      return null;
  }
}

const KNOWN_FLAGS = new Set([
  'IND',
  'AUS',
  'ENG',
  'PAK',
  'SA',
  'NZ',
  'SL',
  'BAN',
  'AFG',
  'IRE',
  'NED',
  'WI',
]);

export function TeamFlag({ shortName = '?', size = 'md', ringed = false }) {
  const code = (shortName || '?').trim().toUpperCase();
  const px = size === 'xl' ? 64 : size === 'lg' ? 50 : size === 'sm' ? 24 : 36;
  const clipId = `flag-clip-${code}`;

  if (KNOWN_FLAGS.has(code)) {
    return (
      <span
        className={`team-flag ${ringed ? 'ringed' : ''}`}
        style={{ width: px, height: px }}
        aria-label={`${code} flag`}
        role="img"
      >
        <svg viewBox="0 0 36 36" width="100%" height="100%">
          <defs>
            <clipPath id={clipId}>
              <circle cx="18" cy="18" r="18" />
            </clipPath>
          </defs>
          <g clipPath={`url(#${clipId})`}>
            <FlagGraphic code={code} />
          </g>
        </svg>
      </span>
    );
  }

  const theme = getTeamTheme(code);
  return (
    <span
      className={`team-flag fallback ${ringed ? 'ringed' : ''}`}
      style={{
        width: px,
        height: px,
        background: theme.bg,
        color: theme.text,
        fontSize: Math.round(px * 0.34),
      }}
      aria-label={code}
    >
      {code.slice(0, 3)}
    </span>
  );
}
