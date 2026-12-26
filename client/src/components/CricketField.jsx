export function StadiumBlueprint({ venue = 'Cricket Stadium', oversLimit = 20, target }) {
  return (
    <div className="stadium-card">
      <div className="stadium-lines" aria-hidden="true" />
      <div className="stadium-title">{venue}</div>
      <div className="stadium-sub">T{oversLimit} International Fixture</div>

      <svg
        className="stadium-svg"
        viewBox="0 0 220 92"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        {/* Flag poles */}
        <path d="M58 26 V10 L70 14 L58 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M162 26 V10 L150 14 L162 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        {/* Outer bowl */}
        <ellipse cx="110" cy="44" rx="82" ry="20" stroke="currentColor" strokeWidth="3.2" />
        <ellipse cx="110" cy="44" rx="60" ry="12" stroke="currentColor" strokeWidth="2.2" opacity="0.7" />
        {/* Pitch strip */}
        <rect x="98" y="40" width="24" height="8" rx="2" stroke="currentColor" strokeWidth="2" />
        {/* Bowl walls */}
        <path d="M28 44 V66 C28 79 65 86 110 86 C155 86 192 79 192 66 V44" stroke="currentColor" strokeWidth="3.2" />
        {/* Arches */}
        <path d="M58 80 V69 C58 64 66 64 66 69 V81" stroke="currentColor" strokeWidth="2.4" opacity="0.85" />
        <path d="M84 84 V72 C84 67 92 67 92 72 V85" stroke="currentColor" strokeWidth="2.4" opacity="0.85" />
        <path d="M106 86 V74 C106 69 114 69 114 74 V86" stroke="currentColor" strokeWidth="2.4" opacity="0.85" />
        <path d="M128 85 V72 C128 67 136 67 136 72 V84" stroke="currentColor" strokeWidth="2.4" opacity="0.85" />
        <path d="M154 81 V69 C154 64 162 64 162 69 V80" stroke="currentColor" strokeWidth="2.4" opacity="0.85" />
      </svg>

      <div className="stadium-foot tabular">
        <span>Format: <strong>{oversLimit} Overs</strong></span>
        <span>{target ? <>Target: <strong>{target}</strong></> : <>Pitch: <strong>Balanced</strong></>}</span>
      </div>
    </div>
  );
}

const DEFAULT_LINEUPS = {
  IND: [
    'R. Sharma',
    'S. Gill',
    'V. Kohli',
    'S. Yadav',
    'R. Pant',
    'H. Pandya',
    'R. Jadeja',
    'A. Patel',
    'K. Yadav',
    'M. Siraj',
    'J. Bumrah',
  ],
  AUS: [
    'T. Head',
    'D. Warner',
    'M. Marsh',
    'S. Smith',
    'G. Maxwell',
    'M. Stoinis',
    'J. Inglis',
    'P. Cummins',
    'M. Starc',
    'A. Zampa',
    'J. Hazlewood',
  ],
};

// 11 symmetric positions keeping the central pitch strip clear
const FIELD_POSITIONS = [
  { x: 50, y: 11, num: '1' },
  { x: 22, y: 21, num: '2' },
  { x: 78, y: 21, num: '3' },
  { x: 13, y: 40, num: '4' },
  { x: 87, y: 40, num: '5' },
  { x: 30, y: 52, num: '6' },
  { x: 70, y: 52, num: '7' },
  { x: 15, y: 69, num: '8' },
  { x: 85, y: 69, num: '9' },
  { x: 33, y: 86, num: '10' },
  { x: 67, y: 86, num: '11' },
];

export function CricketFieldLineup({ teamShort = 'IND', teamName = 'XI' }) {
  const code = teamShort.toUpperCase();
  const players =
    DEFAULT_LINEUPS[code] ||
    Array.from({ length: 11 }, (_, i) => `${code} Player ${i + 1}`);

  return (
    <div className="field-board field-board-xi" aria-label={`${teamName} playing XI`}>
      <svg className="field-lines" viewBox="0 0 340 340" preserveAspectRatio="xMidYMid slice" fill="none" aria-hidden="true">
        {/* Alternating mowed grass stripes */}
        <g className="grass-stripes">
          <rect x="0" y="0" width="34" height="340" className="stripe-a" />
          <rect x="34" y="0" width="34" height="340" className="stripe-b" />
          <rect x="68" y="0" width="34" height="340" className="stripe-a" />
          <rect x="102" y="0" width="34" height="340" className="stripe-b" />
          <rect x="136" y="0" width="34" height="340" className="stripe-a" />
          <rect x="170" y="0" width="34" height="340" className="stripe-b" />
          <rect x="204" y="0" width="34" height="340" className="stripe-a" />
          <rect x="238" y="0" width="34" height="340" className="stripe-b" />
          <rect x="272" y="0" width="34" height="340" className="stripe-a" />
          <rect x="306" y="0" width="34" height="340" className="stripe-b" />
        </g>

        {/* Outer circular boundary & inner 30-yard circle */}
        <circle cx="170" cy="170" r="158" className="boundary-ring" strokeWidth="2.4" />
        <circle cx="170" cy="170" r="102" className="inner-ring" strokeWidth="1.3" strokeDasharray="5 5" />

        {/* Central clay pitch strip */}
        <rect x="150" y="106" width="40" height="128" rx="2" className="pitch-clay" />

        {/* Top end creases (popping, bowling, return) */}
        <line x1="142" y1="118" x2="198" y2="118" className="pitch-crease" strokeWidth="1.4" />
        <line x1="150" y1="106" x2="190" y2="106" className="pitch-crease" strokeWidth="1.4" />
        <line x1="156" y1="88" x2="156" y2="118" className="pitch-crease" strokeWidth="1.4" />
        <line x1="184" y1="88" x2="184" y2="118" className="pitch-crease" strokeWidth="1.4" />
        <circle cx="166" cy="108" r="1.4" className="stump-dot" />
        <circle cx="170" cy="108" r="1.4" className="stump-dot" />
        <circle cx="174" cy="108" r="1.4" className="stump-dot" />

        {/* Bottom end creases (popping, bowling, return) */}
        <line x1="142" y1="222" x2="198" y2="222" className="pitch-crease" strokeWidth="1.4" />
        <line x1="150" y1="234" x2="190" y2="234" className="pitch-crease" strokeWidth="1.4" />
        <line x1="156" y1="222" x2="156" y2="252" className="pitch-crease" strokeWidth="1.4" />
        <line x1="184" y1="222" x2="184" y2="252" className="pitch-crease" strokeWidth="1.4" />
        <circle cx="166" cy="232" r="1.4" className="stump-dot" />
        <circle cx="170" cy="232" r="1.4" className="stump-dot" />
        <circle cx="174" cy="232" r="1.4" className="stump-dot" />
      </svg>

      {FIELD_POSITIONS.map((pos, idx) => (
        <div
          key={pos.num}
          className="jersey-node"
          style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
        >
          <span className="jersey-shirt">
            <span className="jersey-num tabular">{pos.num}</span>
          </span>
          <span className="jersey-name">{players[idx]}</span>
        </div>
      ))}
    </div>
  );
}

export function TrophyHeroArt() {
  return (
    <svg className="trophy-hero-svg" viewBox="0 0 240 240" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="cupGrad" x1="60" y1="30" x2="180" y2="210" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="45%" stopColor="#B8D2FF" />
          <stop offset="100%" stopColor="#3B6DD9" />
        </linearGradient>
        <radialGradient id="glowGrad" cx="50%" cy="46%" r="48%">
          <stop offset="0%" stopColor="#4F8CFF" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#081229" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="120" cy="112" r="106" fill="url(#glowGrad)" />
      {/* Handles */}
      <path d="M72 64 C36 64 36 120 78 124" stroke="url(#cupGrad)" strokeWidth="9" strokeLinecap="round" />
      <path d="M168 64 C204 64 204 120 162 124" stroke="url(#cupGrad)" strokeWidth="9" strokeLinecap="round" />
      {/* Cup body */}
      <path d="M72 48 H168 L156 126 C152 148 138 160 120 160 C102 160 88 148 84 126 Z" fill="url(#cupGrad)" />
      {/* Cricket seam emblem */}
      <circle cx="120" cy="100" r="18" fill="#0B1B42" stroke="#DCEBFF" strokeWidth="2.5" />
      <path d="M108 88 C115 96 115 104 108 112" stroke="#60A5FA" strokeWidth="2.2" strokeLinecap="round" strokeDasharray="3 3" />
      <path d="M132 88 C125 96 125 104 132 112" stroke="#60A5FA" strokeWidth="2.2" strokeLinecap="round" strokeDasharray="3 3" />
      {/* Stem & base */}
      <rect x="108" y="158" width="24" height="24" rx="4" fill="url(#cupGrad)" />
      <path d="M84 188 H156 L166 206 H74 Z" fill="url(#cupGrad)" />
      <rect x="66" y="204" width="108" height="10" rx="5" fill="#7CA7FF" />
    </svg>
  );
}
