import { useCallback, useEffect, useRef, useState } from 'react';
import {
  apiRequest,
  clearStoredAuth,
  getStoredAuth,
  setStoredAuth,
} from './api.js';
import { RouterProvider, matchPath, useRouter } from './router.jsx';
import { useMatchStream } from './hooks/useMatchStream.js';
import {
  requestWicketAlertPermission,
  showWicketNotification,
} from './utils/notifications.js';
import { AppShell } from './components/AppShell.jsx';
import { HomePage } from './pages/HomePage.jsx';
import { MatchPage } from './pages/MatchPage.jsx';
import { PredictPage } from './pages/PredictPage.jsx';
import { ChatPage } from './pages/ChatPage.jsx';
import { LeaderboardPage } from './pages/LeaderboardPage.jsx';
import { AuthPage } from './pages/AuthPage.jsx';
import { AdminPage } from './pages/AdminPage.jsx';
import { ProfilePage } from './pages/ProfilePage.jsx';
import { WelcomePage } from './pages/WelcomePage.jsx';

const FAV_KEY = 'krikbuzz_favorites';
const ALERTS_KEY = 'krikbuzz_wicket_alerts';
const THEME_KEY = 'krikbuzz_theme';
const CACHE_MATCHES_KEY = 'krikbuzz_cached_matches';

function loadTheme() {
  try {
    return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

function loadCachedMatches() {
  try {
    const raw = localStorage.getItem(CACHE_MATCHES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadCachedBalls(matchId, round = null) {
  if (!matchId) return [];
  try {
    const raw = localStorage.getItem(`krikbuzz_cached_balls_${matchId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      // Legacy cache format without round tag — discard when round is known
      return round !== null ? [] : parsed;
    }
    if (round !== null && parsed.round !== round) return [];
    return Array.isArray(parsed.balls) ? parsed.balls : [];
  } catch {
    return [];
  }
}

function saveCachedBalls(matchId, round, ballsList) {
  if (!matchId) return;
  try {
    localStorage.setItem(
      `krikbuzz_cached_balls_${matchId}`,
      JSON.stringify({ round: round || 1, balls: ballsList.slice(-120) })
    );
  } catch {
    // Ignore storage quota errors
  }
}

function loadFavorites() {
  try {
    const raw = localStorage.getItem(FAV_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadAlertsEnabled() {
  try {
    return localStorage.getItem(ALERTS_KEY) === 'true';
  } catch {
    return false;
  }
}

function AppContent() {
  const { pathname } = useRouter();
  const route = matchPath(pathname);

  const [auth, setAuth] = useState(() => getStoredAuth());
  const [theme, setTheme] = useState(() => loadTheme());
  const [favorites, setFavorites] = useState(() => loadFavorites());
  const [alertsEnabled, setAlertsEnabled] = useState(() => loadAlertsEnabled());
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [matches, setMatches] = useState(() => loadCachedMatches());
  const [loadingMatches, setLoadingMatches] = useState(() => loadCachedMatches().length === 0);
  const [loadError, setLoadError] = useState('');

  const [selectedMatchId, setSelectedMatchId] = useState('');
  const [balls, setBalls] = useState([]);
  const [predictions, setPredictions] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [chatMessages, setChatMessages] = useState([]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // Ignore storage quota errors
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', theme === 'dark' ? '#070d1b' : '#7bdff2');
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const toggleFavorite = useCallback((matchId) => {
    setFavorites((prev) => {
      const next = prev.includes(matchId)
        ? prev.filter((id) => id !== matchId)
        : [...prev, matchId];
      try {
        localStorage.setItem(FAV_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  }, []);

  const toggleWicketAlerts = useCallback(async () => {
    if (alertsEnabled) {
      setAlertsEnabled(false);
      localStorage.setItem(ALERTS_KEY, 'false');
      return { ok: true, enabled: false };
    }
    const perm = await requestWicketAlertPermission();
    if (perm === 'granted') {
      setAlertsEnabled(true);
      localStorage.setItem(ALERTS_KEY, 'true');
      return { ok: true, enabled: true };
    }
    return { ok: false, enabled: false, permission: perm };
  }, [alertsEnabled]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    if (route.params?.matchId && route.params.matchId !== selectedMatchId) {
      setSelectedMatchId(route.params.matchId);
    }
  }, [route.params?.matchId, selectedMatchId]);

  const activeMatchId = route.params?.matchId || selectedMatchId;
  const activeMatch =
    matches.find((m) => m.matchId === activeMatchId) || null;

  const fetchMatches = useCallback(async () => {
    try {
      const data = await apiRequest('/api/matches');
      const list = Array.isArray(data.matches) ? data.matches : [];
      setMatches(list);
      try {
        localStorage.setItem(CACHE_MATCHES_KEY, JSON.stringify(list));
      } catch {
        // Ignore storage quota errors
      }
      setLoadError('');
      setSelectedMatchId((prev) => {
        if (prev && list.some((m) => m.matchId === prev)) return prev;
        const demo = list.find((m) => m.matchId === 'demo');
        return demo ? demo.matchId : list[0]?.matchId || '';
      });
    } catch (err) {
      const cached = loadCachedMatches();
      if (cached.length > 0 && !navigator.onLine) {
        setMatches(cached);
        setLoadError('');
      } else {
        setLoadError(err.message || 'Unable to connect to server.');
      }
    } finally {
      setLoadingMatches(false);
    }
  }, []);

  const fetchPredictions = useCallback(async (matchId, hasToken) => {
    if (!matchId || !hasToken) {
      setPredictions([]);
      return;
    }
    try {
      const data = await apiRequest(`/api/matches/${matchId}/predictions/me`);
      setPredictions(Array.isArray(data.predictions) ? data.predictions : []);
    } catch {
      // Ignore transient errors
    }
  }, []);

  const fetchLeaderboard = useCallback(async (matchId) => {
    if (!matchId) {
      setLeaderboard([]);
      return;
    }
    try {
      const data = await apiRequest(`/api/matches/${matchId}/leaderboard`);
      setLeaderboard(Array.isArray(data.leaderboard) ? data.leaderboard : []);
    } catch {
      // Ignore transient errors
    }
  }, []);

  const fetchChat = useCallback(async (matchId) => {
    if (!matchId) {
      setChatMessages([]);
      return;
    }
    try {
      const data = await apiRequest(`/api/matches/${matchId}/chat`);
      setChatMessages(Array.isArray(data.messages) ? data.messages : []);
    } catch {
      // Ignore transient errors
    }
  }, []);

  useEffect(() => {
    fetchMatches();
  }, [fetchMatches]);

  const activeMatchRound = activeMatch?.round || 1;
  const activeMatchRoundRef = useRef(activeMatchRound);
  activeMatchRoundRef.current = activeMatchRound;

  useEffect(() => {
    setBalls(loadCachedBalls(activeMatchId, activeMatchRound));
    setPredictions([]);
    setLeaderboard([]);
    setChatMessages([]);
    if (!activeMatchId) return;

    fetchLeaderboard(activeMatchId);
    fetchChat(activeMatchId);
    fetchPredictions(activeMatchId, Boolean(auth.token));
  }, [activeMatchId, auth.token, fetchLeaderboard, fetchChat, fetchPredictions]);

  const mergeBall = useCallback((incoming) => {
    const incomingRound = incoming.round || 1;
    setBalls((prev) => {
      // If a newer match round started, clear stale previous-round deliveries
      const hasOlderRound = prev.some((b) => (b.round || 1) < incomingRound);
      if (hasOlderRound) {
        const next = [incoming];
        saveCachedBalls(incoming.matchId, incomingRound, next);
        return next;
      }

      // If this ball is from an older round than what we already display, skip it
      if (prev.some((b) => (b.round || 1) > incomingRound)) {
        return prev;
      }

      const existingIdx = prev.findIndex((b) => b.seq === incoming.seq);
      if (existingIdx !== -1) {
        const existing = prev[existingIdx];
        // Update if incoming is newer (e.g. after a DB reset or AI commentary enrichment)
        if (
          existing.commentary === incoming.commentary &&
          existing.over === incoming.over &&
          existing.ballInOver === incoming.ballInOver
        ) {
          return prev;
        }
        const next = [...prev];
        next[existingIdx] = incoming;
        saveCachedBalls(incoming.matchId, incomingRound, next);
        return next;
      }

      const next = [...prev, incoming];
      next.sort((a, b) => a.seq - b.seq);
      saveCachedBalls(incoming.matchId, incomingRound, next);
      return next;
    });
  }, []);

  const matchesTimerRef = useRef(null);
  const scoresTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (matchesTimerRef.current) clearTimeout(matchesTimerRef.current);
      if (scoresTimerRef.current) clearTimeout(scoresTimerRef.current);
    };
  }, []);

  const scheduleMatchesRefresh = useCallback(() => {
    if (matchesTimerRef.current) clearTimeout(matchesTimerRef.current);
    matchesTimerRef.current = setTimeout(() => fetchMatches(), 150);
  }, [fetchMatches]);

  const scheduleScoresRefresh = useCallback(
    (matchId, hasToken) => {
      if (scoresTimerRef.current) clearTimeout(scoresTimerRef.current);
      scoresTimerRef.current = setTimeout(() => {
        fetchLeaderboard(matchId);
        fetchPredictions(matchId, hasToken);
      }, 200);
    },
    [fetchLeaderboard, fetchPredictions]
  );

  const activeMatchRef = useRef(null);
  activeMatchRef.current = activeMatch;

  const handleWsBall = useCallback(
    (ball) => {
      mergeBall(ball);
      scheduleMatchesRefresh();

      // Only trigger push notification for fresh live wickets (never historical replay)
      if (alertsEnabled && ball.isWicket) {
        const createdMs = ball.createdAt ? Date.parse(ball.createdAt) : Date.now();
        if (Number.isFinite(createdMs) && Date.now() - createdMs < 20_000) {
          showWicketNotification(activeMatchRef.current, ball);
        }
      }

      const isLegal =
        ball.extras?.type !== 'wide' && ball.extras?.type !== 'noball';
      if (isLegal && ball.ballInOver === 6) {
        scheduleScoresRefresh(activeMatchId, Boolean(auth.token));
      }
    },
    [
      mergeBall,
      scheduleMatchesRefresh,
      scheduleScoresRefresh,
      alertsEnabled,
      activeMatchId,
      auth.token,
    ]
  );

  const handleWsChat = useCallback((msg) => {
    setChatMessages((prev) => {
      if (msg._id && prev.some((m) => m._id === msg._id)) return prev;
      return [...prev, msg];
    });
  }, []);

  const handleWsCommentary = useCallback((msg) => {
    if (typeof msg.seq !== 'number' || !msg.commentary) return;
    setBalls((prev) =>
      prev.map((b) =>
        b.seq === msg.seq ? { ...b, commentary: msg.commentary } : b
      )
    );
  }, []);

  const handleWsLeaderboardUpdate = useCallback(() => {
    scheduleScoresRefresh(activeMatchId, Boolean(auth.token));
  }, [scheduleScoresRefresh, activeMatchId, auth.token]);

  const handleWsInningsSummary = useCallback((msg) => {
    if (!msg?.summary || !msg.matchId) return;
    setMatches((prev) =>
      prev.map((m) => {
        if (m.matchId !== msg.matchId) return m;
        const others = (m.inningsSummaries || []).filter(
          (s) => s.innings !== msg.summary.innings
        );
        return {
          ...m,
          inningsSummaries: [...others, msg.summary].sort(
            (a, b) => a.innings - b.innings
          ),
        };
      })
    );
  }, []);

  const handleWsMatchLoop = useCallback((msg) => {
    if (!msg?.matchId) return;
    setMatches((prev) =>
      prev.map((m) =>
        m.matchId === msg.matchId
          ? {
              ...m,
              round: msg.round || (m.round || 1) + 1,
              innings: 1,
              target: null,
              legalBalls: 0,
              status: 'live',
              score: { runs: 0, wickets: 0, overs: 0, balls: 0 },
              inningsSummaries: [],
            }
          : m
      )
    );
    if (msg.matchId === activeMatchId) {
      setBalls([]);
      try {
        localStorage.removeItem(`krikbuzz_cached_balls_${msg.matchId}`);
      } catch {
        // Ignore storage errors
      }
    }
  }, [activeMatchId]);

  const { status: wsStatus } = useMatchStream(activeMatchId, {
    onBall: handleWsBall,
    onChat: handleWsChat,
    onCommentary: handleWsCommentary,
    onLeaderboardUpdate: handleWsLeaderboardUpdate,
    onInningsSummary: handleWsInningsSummary,
    onMatchLoop: handleWsMatchLoop,
  });

  const handleAuthSuccess = (token, user) => {
    setStoredAuth(token, user);
    setAuth({ token, user });
  };

  const handleLogout = () => {
    clearStoredAuth();
    setAuth({ token: null, user: null });
    setPredictions([]);
  };

  const handleAdminBallEmitted = (ball, updatedMatch) => {
    mergeBall(ball);
    if (updatedMatch) {
      setMatches((prev) =>
        prev.map((m) => (m.matchId === updatedMatch.matchId ? updatedMatch : m))
      );
    }
    const isLegal =
      ball.extras?.type !== 'wide' && ball.extras?.type !== 'noball';
    if (isLegal && ball.ballInOver === 6) {
      fetchLeaderboard(activeMatchId);
      fetchPredictions(activeMatchId, Boolean(auth.token));
    }
  };

  const handlePredictionCreated = (prediction) => {
    setPredictions((prev) => [...prev, prediction]);
    fetchLeaderboard(activeMatchId);
  };

  let pageTitle = '';
  let pageSub = '';
  let backTo = null;

  if (route.name === 'match') {
    backTo = '/matches';
  } else if (route.name === 'predict') {
    pageTitle = 'Predict Over';
    pageSub = activeMatch
      ? `${activeMatch.teamA?.shortName} vs ${activeMatch.teamB?.shortName}`
      : '';
    backTo = `/matches/${activeMatchId || 'demo'}`;
  } else if (route.name === 'chat') {
    pageTitle = 'Fan Chat';
    pageSub = activeMatch?.title || 'Live stadium banter';
    backTo = `/matches/${activeMatchId || 'demo'}`;
  }

  let view = null;
  if (route.name === 'welcome') {
    view = <WelcomePage />;
  } else if (route.name === 'home') {
    view = (
      <HomePage
        matches={matches}
        loading={loadingMatches}
        error={loadError}
        user={auth.user}
        favorites={favorites}
        onToggleFavorite={toggleFavorite}
      />
    );
  } else if (route.name === 'match') {
    view = (
      <MatchPage
        match={activeMatch}
        loading={loadingMatches}
        error={loadError}
        balls={balls}
        leaderboard={leaderboard}
        chatMessages={chatMessages}
        user={auth.user}
        alertsEnabled={alertsEnabled}
        onToggleAlerts={toggleWicketAlerts}
      />
    );
  } else if (route.name === 'predict') {
    view = (
      <PredictPage
        match={activeMatch}
        balls={balls}
        user={auth.user}
        predictions={predictions}
        onPredictionCreated={handlePredictionCreated}
      />
    );
  } else if (route.name === 'chat') {
    view = (
      <ChatPage
        match={activeMatch}
        messages={chatMessages}
        user={auth.user}
        wsStatus={wsStatus}
      />
    );
  } else if (route.name === 'leaderboard') {
    view = (
      <LeaderboardPage
        matches={matches}
        selectedMatchId={activeMatchId}
        onSelectMatch={setSelectedMatchId}
        leaderboard={leaderboard}
        currentUserId={auth.user?.id}
      />
    );
  } else if (route.name === 'auth') {
    view = (
      <AuthPage
        initialMode={route.params.mode}
        onAuthSuccess={handleAuthSuccess}
      />
    );
  } else if (route.name === 'admin') {
    view = (
      <AdminPage
        user={auth.user}
        matches={matches}
        selectedMatch={activeMatch}
        selectedMatchId={activeMatchId}
        onSelectMatch={setSelectedMatchId}
        balls={balls}
        onBallEmitted={handleAdminBallEmitted}
        onMatchRefresh={fetchMatches}
      />
    );
  } else if (route.name === 'profile') {
    view = (
      <ProfilePage
        user={auth.user}
        predictions={predictions}
        activeMatchId={activeMatchId}
        theme={theme}
        onToggleTheme={toggleTheme}
        onLogout={handleLogout}
      />
    );
  }

  return (
    <AppShell
      route={route}
      activeMatch={activeMatch}
      activeMatchId={activeMatchId}
      pageTitle={pageTitle}
      pageSub={pageSub}
      backTo={backTo}
      wsStatus={wsStatus}
      user={auth.user}
      theme={theme}
      onToggleTheme={toggleTheme}
      isFavorite={activeMatch ? favorites.includes(activeMatch.matchId) : false}
      onToggleFavorite={toggleFavorite}
      isOnline={isOnline}
      noBottomPad={route.name === 'chat'}
    >
      {view}
    </AppShell>
  );
}

export default function App() {
  return (
    <RouterProvider>
      <AppContent />
    </RouterProvider>
  );
}
