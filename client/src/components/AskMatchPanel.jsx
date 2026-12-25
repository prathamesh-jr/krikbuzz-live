import { useState } from 'react';
import { apiRequest } from '../api.js';
import { IconSend, IconSparkles } from './Icons.jsx';

const SUGGESTED_QUESTIONS = [
  'Who is the top scorer?',
  'Who has the most wickets?',
  'What is the current run rate?',
  'How many sixes have been hit?',
  'Who won the 2011 World Cup?',
];

export function AskMatchPanel({ matchId }) {
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [history, setHistory] = useState([]);

  const ask = async (rawQ) => {
    const q = (rawQ ?? question).trim();
    if (!q || !matchId) return;

    setBusy(true);
    setError('');

    try {
      const data = await apiRequest(`/api/matches/${matchId}/ask`, {
        method: 'POST',
        body: JSON.stringify({ question: q }),
      });
      setHistory((prev) => [{ question: q, ...data, id: Date.now() }, ...prev]);
      setQuestion('');
    } catch (err) {
      setError(err.message || 'Could not answer your question right now.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="comm-card" aria-label="Ask the match AI analyst">
      <div className="comm-head">
        <span className="comm-head-title">
          <IconSparkles size={15} /> Ask the Match
        </span>
        <span className="page-subtitle" style={{ margin: 0, fontSize: 11 }}>
          Stored stats only
        </span>
      </div>

      <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="filter-row" aria-label="Suggested questions">
          {SUGGESTED_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              className="filter-chip"
              disabled={busy}
              onClick={() => ask(q)}
            >
              {q}
            </button>
          ))}
        </div>

        <form
          className="composer-row"
          onSubmit={(e) => {
            e.preventDefault();
            ask(question);
          }}
        >
          <input
            type="text"
            className="input"
            aria-label="Ask a question about this match"
            placeholder="e.g. Who is the top scorer?"
            maxLength={300}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            disabled={busy}
          />
          <button
            type="submit"
            className="btn btn-primary"
            aria-label="Ask question"
            disabled={busy || !question.trim()}
            style={{ minWidth: 48, padding: '0 14px' }}
          >
            <IconSend size={17} />
          </button>
        </form>

        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}

        {busy && (
          <div className="page-subtitle" role="status" style={{ margin: 0 }}>
            Checking stored match data...
          </div>
        )}

        {history.length === 0 && !busy ? (
          <div className="empty-box" style={{ padding: '18px 10px' }}>
            <p className="empty-desc">
              Ask about scorers, wickets, run rate, or boundaries. Questions outside stored match data are safely refused.
            </p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {history.map((item) => (
              <article
                key={item.id}
                className={`ask-answer-card ${item.answered ? 'grounded' : 'refused'}`}
              >
                <div className="ask-q">{item.question}</div>
                <p className="ask-a">{item.answer}</p>
                <div className="ask-meta tabular">
                  <span className={`pts-badge ${item.answered ? 'win' : 'pending'}`} style={{ fontSize: 10, padding: '2px 8px' }}>
                    {item.answered ? 'Verified from match data' : 'Not in stored data'}
                  </span>
                  {item.summary && (
                    <span>
                      {item.summary.score} ({item.summary.overs} ov • {item.summary.deliveries} balls)
                    </span>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
