const TEAM_PALETTES = {
  IND: { bg: 'linear-gradient(135deg, #1d4ed8, #0ea5e9)', text: '#ffffff' },
  AUS: { bg: 'linear-gradient(135deg, #eab308, #16a34a)', text: '#091a0d' },
  ENG: { bg: 'linear-gradient(135deg, #be123c, #1e3a8a)', text: '#ffffff' },
  PAK: { bg: 'linear-gradient(135deg, #047857, #10b981)', text: '#ffffff' },
  SA: { bg: 'linear-gradient(135deg, #15803d, #facc15)', text: '#06190c' },
  NZ: { bg: 'linear-gradient(135deg, #334155, #0f172a)', text: '#f8fafc' },
};

const FALLBACK_PALETTES = [
  { bg: 'linear-gradient(135deg, #0ea5e9, #6366f1)', text: '#ffffff' },
  { bg: 'linear-gradient(135deg, #00c88c, #0284c7)', text: '#04211a' },
  { bg: 'linear-gradient(135deg, #f97316, #e11d48)', text: '#ffffff' },
  { bg: 'linear-gradient(135deg, #8b5cf6, #ec4899)', text: '#ffffff' },
];

export function getTeamTheme(shortName = '') {
  const key = shortName.toUpperCase();
  if (TEAM_PALETTES[key]) return TEAM_PALETTES[key];
  const hash = [...key].reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  return FALLBACK_PALETTES[hash % FALLBACK_PALETTES.length];
}

export function getBallBadge(ball) {
  if (ball.isWicket) return { label: 'W', variant: 'wicket', headline: 'WICKET!' };
  const extraType = ball.extras?.type;
  if (extraType === 'wide') return { label: 'WD', variant: 'extra', headline: 'WIDE' };
  if (extraType === 'noball') return { label: 'NB', variant: 'extra', headline: 'NO BALL' };
  if (ball.runs === 6) return { label: '6', variant: 'six', headline: 'MASSIVE SIX!' };
  if (ball.runs === 4) return { label: '4', variant: 'four', headline: 'FOUR!' };
  if (ball.runs === 0) return { label: '0', variant: 'dot', headline: '' };
  return { label: String(ball.runs), variant: 'run', headline: '' };
}

export function formatTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function getInitials(name = '?') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() || '')
    .join('') || '?';
}

export function computeTargetOver(match, balls = []) {
  if (!match) return { currentOver: 0, targetOver: 0, canPredict: false };
  const currentOver = Math.floor((match.legalBalls ?? 0) / 6);
  const currentOverStarted =
    (match.legalBalls ?? 0) % 6 > 0 ||
    balls.some((b) => b.innings === match.innings && b.over === currentOver);
  const targetOver = currentOverStarted ? currentOver + 1 : currentOver;
  const canPredict =
    match.status !== 'completed' && targetOver < (match.oversLimit ?? 20);
  return { currentOver, currentOverStarted, targetOver, canPredict };
}
