import { getBallBadge } from '../utils/cricket.js';

export function BallBadge({ ball, size = 'md' }) {
  const badge = getBallBadge(ball);
  return (
    <span
      className={`ball-badge ${size === 'sm' ? 'sm' : ''} ${badge.variant}`}
      title={`${ball.over}.${ball.ballInOver} ${ball.commentary || ''}`}
    >
      {badge.label}
    </span>
  );
}
