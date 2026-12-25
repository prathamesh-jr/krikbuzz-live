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
  IND: ['R. Sharma', 'S. Gill', 'V. Kohli', 'S. Yadav', 'H. Pandya', 'R. Jadeja', 'J. Bumrah'],
  AUS: ['T. Head', 'D. Warner', 'M. Marsh', 'G. Maxwell', 'M. Stoinis', 'P. Cummins', 'M. Starc'],
};

const FIELD_POSITIONS = [
  { x: 50, y: 17, num: '1', role: 'OPN' },
  { x: 24, y: 31, num: '2', role: 'OPN' },
  { x: 76, y: 31, num: '3', role: 'BAT' },
  { x: 50, y: 49, num: '4', role: 'STR' },
  { x: 22, y: 61, num: '5', role: 'AR' },
  { x: 78, y: 61, num: '6', role: 'AR' },
  { x: 50, y: 80, num: '7', role: 'BWL' },
];

export function CricketFieldLineup({ teamShort = 'IND', teamName = 'XI' }) {
  const code = teamShort.toUpperCase();
  const players =
    DEFAULT_LINEUPS[code] || [
      `${code} Opener 1`,
      `${code} Opener 2`,
      `${code} No. 3`,
      `${code} Captain`,
      `${code} All-Rounder`,
      `${code} Finisher`,
      `${code} Lead Bowler`,
    ];

  return (
    <div className="field-board" aria-label={`${teamName} playing lineup`}>
      <svg className="field-lines" viewBox="0 0 320 260" fill="none" aria-hidden="true">
        <ellipse cx="160" cy="130" rx="148" ry="118" stroke="rgba(148,179,255,0.22)" strokeWidth="1.5" />
        <ellipse cx="160" cy="130" rx="92" ry="74" stroke="rgba(148,179,255,0.18)" strokeWidth="1.2" strokeDasharray="5 5" />
        <rect x="145" y="102" width="30" height="56" rx="3" fill="rgba(255,255,255,0.06)" stroke="rgba(148,179,255,0.28)" strokeWidth="1.2" />
        <line x1="149" y1="112" x2="171" y2="112" stroke="rgba(255,255,255,0.35)" strokeWidth="1.2" />
        <line x1="149" y1="148" x2="171" y2="148" stroke="rgba(255,255,255,0.35)" strokeWidth="1.2" />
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
