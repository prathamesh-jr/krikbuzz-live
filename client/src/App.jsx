import { useCallback, useEffect, useRef, useState } from 'react';
import {
  apiRequest,
  clearStoredAuth,
  getStoredAuth,
  setStoredAuth,
} from './api.js';
import { RouterProvider, matchPath, useRouter } from './router.jsx';
import { useMatchStream } from './hooks/useMatchStream.js';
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

function loadFavorites() {
  try {
    const raw = localStorage.getItem(FAV_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function AppContent() {
  const { pathname } = useRouter();
  const route = matchPath(pathname);

  const [auth, setAuth] = useState(() => getStoredAuth());
  const [favorites, setFavorites] = useState(() => loadFavorites());
  const [matches, setMatches] = useState([]);
  const [loadingMatches, setLoadingMatches] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [selectedMatchId, setSelectedMatchId] = useState('');
  const [balls, setBalls] = useState([]);
  const [predictions, setPredictions] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [chatMessages, setChatMessages] = useState([]);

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
      setLoadError('');
      setSelectedMatchId((prev) => {
        if (prev && list.some((m) => m.matchId === prev)) return prev;
        const demo = list.find((m) => m.matchId === 'demo');
        return demo ? demo.matchId : list[0]?.matchId || '';
      });
    } catch (err) {
      setLoadError(err.message || 'Unable to connect to server.');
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

  useEffect(() => {
    setBalls([]);
    setPredictions([]);
    setLeaderboard([]);
    setChatMessages([]);
    if (!activeMatchId) return;

    fetchLeaderboard(activeMatchId);
    fetchChat(activeMatchId);
    fetchPredictions(activeMatchId, Boolean(auth.token));
  }, [activeMatchId, auth.token, fetchLeaderboard, fetchChat, fetchPredictions]);

  const mergeBall = useCallback((incoming) => {
    setBalls((prev) => {
      if (prev.some((b) => b.seq === incoming.seq)) return prev;
      const next = [...prev, incoming];
      next.sort((a, b) => a.seq - b.seq);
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

  const handleWsBall = useCallback(
    (ball) => {
      mergeBall(ball);
      scheduleMatchesRefresh();

      const isLegal =
        ball.extras?.type !== 'wide' && ball.extras?.type !== 'noball';
      if (isLegal && ball.ballInOver === 6) {
        scheduleScoresRefresh(activeMatchId, Boolean(auth.token));
      }
    },
    [mergeBall, scheduleMatchesRefresh, scheduleScoresRefresh, activeMatchId, auth.token]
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

  const { status: wsStatus } = useMatchStream(activeMatchId, {
    onBall: handleWsBall,
    onChat: handleWsChat,
    onCommentary: handleWsCommentary,
    onLeaderboardUpdate: handleWsLeaderboardUpdate,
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
    backTo = '/';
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
      isFavorite={activeMatch ? favorites.includes(activeMatch.matchId) : false}
      onToggleFavorite={toggleFavorite}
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
