import { createContext, useCallback, useContext, useEffect, useState } from 'react';

const RouterContext = createContext(null);

export function RouterProvider({ children }) {
  const [location, setLocation] = useState(() => ({
    pathname: window.location.pathname || '/',
    search: window.location.search || '',
    state: window.history.state || null,
  }));

  useEffect(() => {
    const handlePop = () => {
      setLocation({
        pathname: window.location.pathname || '/',
        search: window.location.search || '',
        state: window.history.state || null,
      });
    };

    window.addEventListener('popstate', handlePop);
    return () => window.removeEventListener('popstate', handlePop);
  }, []);

  const navigate = useCallback((to, { replace = false, state = null } = {}) => {
    const url = new URL(to, window.location.origin);
    const fullPath = `${url.pathname}${url.search}`;
    if (replace) {
      window.history.replaceState(state, '', fullPath);
    } else {
      window.history.pushState(state, '', fullPath);
    }
    setLocation({ pathname: url.pathname, search: url.search, state });
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  return (
    <RouterContext.Provider value={{ ...location, navigate }}>
      {children}
    </RouterContext.Provider>
  );
}

export function useRouter() {
  const ctx = useContext(RouterContext);
  if (!ctx) throw new Error('useRouter must be used inside RouterProvider');
  return ctx;
}

export function matchPath(pathname) {
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;

  if (clean === '/' || clean === '/matches') {
    return { name: 'home', params: {} };
  }
  if (clean === '/welcome') {
    return { name: 'welcome', params: {} };
  }
  if (clean === '/leaderboard') {
    return { name: 'leaderboard', params: {} };
  }
  if (clean === '/auth' || clean === '/login' || clean === '/signup') {
    return {
      name: 'auth',
      params: { mode: clean === '/signup' ? 'signup' : 'login' },
    };
  }
  if (clean === '/admin') {
    return { name: 'admin', params: {} };
  }
  if (clean === '/profile') {
    return { name: 'profile', params: {} };
  }

  let m = clean.match(/^\/matches\/([^/]+)\/predict$/);
  if (m) return { name: 'predict', params: { matchId: decodeURIComponent(m[1]) } };

  m = clean.match(/^\/matches\/([^/]+)\/chat$/);
  if (m) return { name: 'chat', params: { matchId: decodeURIComponent(m[1]) } };

  m = clean.match(/^\/matches\/([^/]+)$/);
  if (m) return { name: 'match', params: { matchId: decodeURIComponent(m[1]) } };

  return { name: 'home', params: {} };
}

export function Link({ to, className, onClick, children, ...rest }) {
  const { navigate } = useRouter();
  return (
    <a
      href={to}
      className={className}
      onClick={(e) => {
        if (
          e.defaultPrevented ||
          e.button !== 0 ||
          e.metaKey ||
          e.ctrlKey ||
          e.altKey ||
          e.shiftKey
        ) {
          return;
        }
        e.preventDefault();
        onClick?.(e);
        navigate(to);
      }}
      {...rest}
    >
      {children}
    </a>
  );
}
