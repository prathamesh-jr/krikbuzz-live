import { GoogleGenAI } from '@google/genai';

const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const GEMINI_TIMEOUT_MS = 4500;

const LOCAL_BLOCK_PATTERNS = [
  /\b(idiot|stupid|moron|loser|shut up|dumbass|asshole|bastard|fuck|shit|bitch)\b/i,
  /\b(kill yourself|kys)\b/i,
  /(.)\1{9,}/,
];

let aiClient = null;
let initializedKey = null;

function getClient() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  if (!aiClient || initializedKey !== apiKey) {
    aiClient = new GoogleGenAI({ apiKey });
    initializedKey = apiKey;
  }
  return aiClient;
}

function withTimeout(promise, ms) {
  let timer = null;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`Gemini request timed out after ${ms}ms`));
    }, ms);
  });

  return Promise.race([promise, timeout]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

function cleanOneLine(text, fallback) {
  if (typeof text !== 'string') return fallback;
  const cleaned = text.replace(/\s+/g, ' ').replace(/^["']|["']$/g, '').trim();
  if (!cleaned) return fallback;
  return cleaned.length > 220 ? `${cleaned.slice(0, 217).trim()}...` : cleaned;
}

function localModerationFallback(text) {
  for (const pattern of LOCAL_BLOCK_PATTERNS) {
    if (pattern.test(text)) {
      return {
        allowed: false,
        reason: 'Message violates community guidelines.',
      };
    }
  }
  return { allowed: true };
}

export async function generateBallCommentary(ball, matchState) {
  const fallback =
    ball?.commentary ||
    `${ball.bowler} to ${ball.batter}, ${ball.runs} run${ball.runs === 1 ? '' : 's'}.`;

  const ai = getClient();
  if (!ai) return fallback;

  const extrasLabel =
    ball.extras?.type && ball.extras.type !== 'none'
      ? `extra: ${ball.extras.type} (+${ball.extras.runs})`
      : 'no extras';
  const wicketLabel = ball.isWicket ? `WICKET (${ball.wicketType})` : 'no wicket';
  const scoreLine = `${matchState.score.runs}/${matchState.score.wickets} (${matchState.score.overs}.${matchState.score.balls} ov)`;
  const targetInfo =
    matchState.innings === 2 && matchState.target
      ? `, chasing ${matchState.target}`
      : '';

  const prompt = [
    'Write ONE short, energetic live cricket commentary sentence (max 20 words, no hashtags, no emojis, no quotes).',
    'STRICT RULE: Use ONLY the facts provided below. Do NOT invent any other player names, wicketkeepers, fielders, or details not listed.',
    `Delivery: ${ball.over}.${ball.ballInOver} | Bowler: ${ball.bowler} | Batter: ${ball.batter}`,
    `Outcome: ${ball.runs} bat runs, ${extrasLabel}, ${wicketLabel}`,
    `Score after ball: Innings ${matchState.innings}, ${scoreLine}${targetInfo}.`,
  ].join('\n');

  try {
    const response = await withTimeout(
      ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: prompt,
        config: {
          temperature: 0.6,
          maxOutputTokens: 60,
        },
      }),
      GEMINI_TIMEOUT_MS
    );

    return cleanOneLine(response?.text, fallback);
  } catch (err) {
    console.warn(`[gemini] Commentary fallback used: ${err.message}`);
    return fallback;
  }
}

export async function moderateChatMessage(text) {
  const input = typeof text === 'string' ? text.trim() : '';
  if (!input) {
    return { allowed: false, reason: 'Message cannot be empty.' };
  }

  const ai = getClient();
  if (!ai) {
    return localModerationFallback(input);
  }

  const prompt = [
    'You are a strict but fair moderator for a live cricket fan chat.',
    'Disallow abuse, profanity, hate speech, harassment, threats, explicit content, or spam.',
    'Allow normal sports banter, excitement, cheering, and predictions.',
    'Respond ONLY with JSON: {"allowed": true} or {"allowed": false, "reason": "short reason"}.',
    `Message: ${JSON.stringify(input)}`,
  ].join('\n');

  try {
    const response = await withTimeout(
      ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: prompt,
        config: {
          temperature: 0,
          maxOutputTokens: 80,
          responseMimeType: 'application/json',
        },
      }),
      GEMINI_TIMEOUT_MS
    );

    const raw = (response?.text || '').trim();
    const parsed = JSON.parse(raw);

    if (typeof parsed?.allowed === 'boolean') {
      return parsed.allowed
        ? { allowed: true }
        : {
            allowed: false,
            reason:
              typeof parsed.reason === 'string' && parsed.reason.trim()
                ? parsed.reason.trim()
                : 'Message violates community guidelines.',
          };
    }

    return localModerationFallback(input);
  } catch (err) {
    console.warn(`[gemini] Moderation fallback used: ${err.message}`);
    return localModerationFallback(input);
  }
}

export async function answerMatchQuestion(question, facts, fallbackFn) {
  const ai = getClient();
  if (!ai) {
    return fallbackFn(question, facts);
  }

  const prompt = [
    'You are a strictly grounded cricket match analyst for "Ask the match".',
    'Answer the user question using ONLY the JSON match data provided below.',
    'NEVER invent any number, player, team stat, weather, crowd size, injury, or outside cricket history.',
    'If the question cannot be answered strictly from the JSON data, set "answered": false and explain briefly that the stored match data does not contain that information.',
    'Respond ONLY with JSON: {"answered": boolean, "answer": "concise factual answer in 1-2 sentences"}.',
    `Match data JSON: ${JSON.stringify(facts)}`,
    `Question: ${JSON.stringify(question)}`,
  ].join('\n');

  try {
    const response = await withTimeout(
      ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: prompt,
        config: {
          temperature: 0,
          maxOutputTokens: 160,
          responseMimeType: 'application/json',
        },
      }),
      GEMINI_TIMEOUT_MS
    );

    const raw = (response?.text || '').trim();
    const parsed = JSON.parse(raw);
    if (typeof parsed?.answered === 'boolean' && typeof parsed?.answer === 'string' && parsed.answer.trim()) {
      return {
        answered: parsed.answered,
        answer: parsed.answer.trim(),
        source: 'ai',
      };
    }

    return fallbackFn(question, facts);
  } catch (err) {
    console.warn(`[gemini] Ask-the-match fallback used: ${err.message}`);
    return fallbackFn(question, facts);
  }
}

export async function generateInningsSummary(facts, fallbackFn) {
  const ai = getClient();
  if (!ai) {
    return fallbackFn(facts);
  }

  const prompt = [
    'You are a crisp cricket broadcast analyst writing an end-of-innings summary.',
    'STRICT RULE: Use ONLY the numbers, players, and events in the JSON data below. NEVER invent facts.',
    'Write 1 concise summary sentence (max 28 words) and EXACTLY 3 short punchy highlight bullets (max 14 words each).',
    'Respond ONLY with JSON: {"summary": "...", "highlights": ["...", "...", "..."]}.',
    `Innings data JSON: ${JSON.stringify(facts)}`,
  ].join('\n');

  try {
    const response = await withTimeout(
      ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: prompt,
        config: {
          temperature: 0.4,
          maxOutputTokens: 220,
          responseMimeType: 'application/json',
        },
      }),
      GEMINI_TIMEOUT_MS
    );

    const parsed = JSON.parse((response?.text || '').trim());
    const highlights = Array.isArray(parsed?.highlights)
      ? parsed.highlights
          .filter((h) => typeof h === 'string' && h.trim())
          .map((h) => h.trim())
          .slice(0, 3)
      : [];

    if (typeof parsed?.summary === 'string' && parsed.summary.trim() && highlights.length === 3) {
      return {
        summary: parsed.summary.trim(),
        highlights,
        source: 'ai',
      };
    }

    return fallbackFn(facts);
  } catch (err) {
    console.warn(`[gemini] Innings summary fallback used: ${err.message}`);
    return fallbackFn(facts);
  }
}
