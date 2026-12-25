import { useEffect, useRef, useState } from 'react';
import { apiRequest } from '../api.js';
import { Link } from '../router.jsx';
import { formatTime, getInitials } from '../utils/cricket.js';
import { IconChat, IconSend } from '../components/Icons.jsx';

export function ChatPage({ match, messages, user, wsStatus }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length]);

  const handleSend = async (e) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || !match) return;

    setBusy(true);
    setError('');

    try {
      await apiRequest(`/api/matches/${match.matchId}/chat`, {
        method: 'POST',
        body: JSON.stringify({ text: trimmed }),
      });
      setText('');
    } catch (err) {
      setError(err.message || 'Message blocked or failed to send.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="chat-screen">
      <div className="chat-screen-head">
        <div>
          <div style={{ fontWeight: 700, fontSize: 14 }}>
            {match ? `${match.teamA?.shortName} vs ${match.teamB?.shortName}` : 'Fan Chat'}
          </div>
          <div className="page-subtitle" style={{ margin: 0, fontSize: 11 }}>
            AI-moderated live chat • {messages.length} recent
          </div>
        </div>
        <span className={`stream-pill ${wsStatus}`}>
          <span className="stream-dot" />
          {wsStatus === 'live' ? 'Live' : 'Sync'}
        </span>
      </div>

      <div className="chat-scroll" aria-label="Live fan chat messages">
        {messages.length === 0 ? (
          <div className="empty-box" style={{ margin: 'auto' }}>
            <div className="empty-icon">
              <IconChat size={22} />
            </div>
            <p className="empty-title">Start the roar</p>
            <p className="empty-desc">
              Share reactions, banter, and bold calls with fans watching live.
            </p>
          </div>
        ) : (
          messages.map((msg, idx) => {
            const isMine = user && msg.userId === user.id;
            return (
              <div
                key={msg._id || `${msg.createdAt}-${idx}`}
                className={`bubble-row ${isMine ? 'mine' : ''}`}
              >
                {!isMine && (
                  <span className="bubble-avatar">{getInitials(msg.username)}</span>
                )}
                <div className="bubble">
                  <div className="bubble-meta">
                    <span>{isMine ? 'You' : msg.username}</span>
                    {msg.role === 'admin' && (
                      <span className="role-pill admin">admin</span>
                    )}
                    <span className="bubble-time tabular">
                      {formatTime(msg.createdAt)}
                    </span>
                  </div>
                  <p className="bubble-text">{msg.text}</p>
                </div>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      <div className="chat-composer">
        {error && <div className="alert alert-error">{error}</div>}
        {user ? (
          <form className="composer-row" onSubmit={handleSend}>
            <input
              type="text"
              className="input"
              placeholder="Write a message..."
              maxLength={500}
              value={text}
              onChange={(e) => setText(e.target.value)}
              disabled={busy}
            />
            <button
              type="submit"
              className="btn btn-primary"
              aria-label="Send message"
              disabled={busy || !text.trim()}
              style={{ minWidth: 48, padding: '0 14px' }}
            >
              <IconSend size={18} />
            </button>
          </form>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <span className="page-subtitle" style={{ margin: 0 }}>
              Sign in to send messages in live chat.
            </span>
            <Link to="/auth" className="btn btn-primary btn-sm">
              Sign In
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
