import { useEffect, useRef, useState } from 'react';
import { apiRequest } from '../api.js';
import { IconMic, IconSend, IconSparkles, IconVolume } from './Icons.jsx';

const SUGGESTED_QUESTIONS = [
  'Who is the top scorer?',
  'Who has the most wickets?',
  'What is the current run rate?',
  'How many sixes have been hit?',
  'Who won the 2011 World Cup?',
];

function getSpeechRecognition() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

export function AskMatchPanel({ matchId }) {
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceSpeak, setVoiceSpeak] = useState(false);
  const [error, setError] = useState('');
  const [history, setHistory] = useState([]);
  const recRef = useRef(null);

  const voiceSupported = Boolean(getSpeechRecognition());
  const ttsSupported =
    typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => {
    return () => {
      try {
        recRef.current?.stop();
      } catch {
        // Ignore cleanup errors
      }
      if (ttsSupported) {
        window.speechSynthesis.cancel();
      }
    };
  }, [ttsSupported]);

  const speak = (text) => {
    if (!ttsSupported || !text) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = 1.03;
    window.speechSynthesis.speak(utter);
  };

  const ask = async (rawQ, forceSpeak = false) => {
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
      if (forceSpeak || voiceSpeak) {
        speak(data.answer);
      }
    } catch (err) {
      setError(err.message || 'Could not answer your question right now.');
    } finally {
      setBusy(false);
    }
  };

  const toggleVoice = () => {
    const SpeechRec = getSpeechRecognition();
    if (!SpeechRec) {
      setError('Voice input is not supported in this browser.');
      return;
    }

    if (listening && recRef.current) {
      recRef.current.stop();
      setListening(false);
      return;
    }

    setError('');
    const rec = new SpeechRec();
    rec.lang = 'en-IN';
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    recRef.current = rec;

    let finalTranscript = '';

    rec.onstart = () => setListening(true);
    rec.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const chunk = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += chunk;
        } else {
          interim += chunk;
        }
      }
      setQuestion((finalTranscript || interim).trim());
    };
    rec.onerror = (event) => {
      setListening(false);
      if (event.error !== 'no-speech' && event.error !== 'aborted') {
        setError(`Voice error: ${event.error}`);
      }
    };
    rec.onend = () => {
      setListening(false);
      const spoken = finalTranscript.trim();
      if (spoken) {
        ask(spoken, true);
      }
    };

    try {
      rec.start();
    } catch {
      setListening(false);
      setError('Could not start microphone.');
    }
  };

  return (
    <section className="comm-card" aria-label="Ask the match AI analyst">
      <div className="comm-head">
        <span className="comm-head-title">
          <IconSparkles size={15} /> Ask the Match
        </span>
        {ttsSupported && (
          <button
            type="button"
            className={`voice-toggle-pill ${voiceSpeak ? 'active' : ''}`}
            aria-pressed={voiceSpeak}
            onClick={() => setVoiceSpeak((v) => !v)}
            title="Toggle spoken AI answers"
          >
            <IconVolume size={13} /> {voiceSpeak ? 'Voice On' : 'Read Aloud'}
          </button>
        )}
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
            placeholder={
              listening ? 'Listening... speak your question' : 'Ask or tap the mic...'
            }
            maxLength={300}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            disabled={busy}
          />
          {voiceSupported && (
            <button
              type="button"
              className={`icon-btn mic-btn ${listening ? 'listening' : ''}`}
              aria-label={listening ? 'Stop listening' : 'Ask by voice'}
              aria-pressed={listening}
              disabled={busy}
              onClick={toggleVoice}
              style={{ width: 46, height: 46 }}
            >
              <IconMic size={18} />
            </button>
          )}
          <button
            type="submit"
            className="btn btn-primary"
            aria-label="Ask question"
            disabled={busy || !question.trim()}
            style={{ minWidth: 46, height: 46, padding: '0 13px' }}
          >
            <IconSend size={17} />
          </button>
        </form>

        {listening && (
          <div className="alert alert-success" role="status">
            Listening... ask &ldquo;Who is the top scorer?&rdquo; or &ldquo;What&apos;s the run rate?&rdquo;
          </div>
        )}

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
              Type or use the mic to ask about scorers, wickets, run rate, or boundaries. Unanswerable questions are safely refused.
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
                  <span
                    className={`pts-badge ${item.answered ? 'win' : 'pending'}`}
                    style={{ fontSize: 10, padding: '2px 8px' }}
                  >
                    {item.answered ? 'Verified from match data' : 'Not in stored data'}
                  </span>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    {ttsSupported && (
                      <button
                        type="button"
                        className="voice-replay-btn"
                        aria-label="Speak answer"
                        onClick={() => speak(item.answer)}
                      >
                        <IconVolume size={13} /> Listen
                      </button>
                    )}
                    {item.summary && (
                      <span>
                        {item.summary.score} ({item.summary.overs} ov)
                      </span>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
