export async function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return null;
  try {
    return await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  } catch (err) {
    console.warn('[pwa] Service worker registration skipped:', err.message);
    return null;
  }
}

export function notificationsSupported() {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export async function requestWicketAlertPermission() {
  if (!notificationsSupported()) {
    return 'unsupported';
  }
  if (Notification.permission === 'granted') return 'granted';
  if (Notification.permission === 'denied') return 'denied';
  try {
    return await Notification.requestPermission();
  } catch {
    return 'denied';
  }
}

export async function showWicketNotification(match, ball) {
  if (!notificationsSupported() || Notification.permission !== 'granted') return;

  const title = `WICKET! ${match?.teamA?.shortName || ''} vs ${match?.teamB?.shortName || ''}`.trim();
  const wicketInfo = ball.wicketType ? ` (${ball.wicketType})` : '';
  const body = `${ball.over}.${ball.ballInOver} — ${ball.batter} OUT${wicketInfo}! ${ball.commentary || ''}`.trim();
  const url = `/matches/${match?.matchId || ball.matchId}`;

  const options = {
    body,
    icon: '/icon.svg',
    badge: '/icon.svg',
    tag: `wicket-${ball.matchId}-${ball.seq}`,
    renotify: true,
    vibrate: [180, 80, 180],
    data: { url },
  };

  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg && typeof reg.showNotification === 'function') {
      await reg.showNotification(title, options);
      return;
    }
  } catch {
    // Fallback to Notification constructor below
  }

  try {
    const n = new Notification(title, options);
    n.onclick = () => {
      window.focus();
      window.location.href = url;
    };
  } catch {
    // Ignore environments blocking Notification constructor
  }
}
