# Krikbuzz Live — Architecture

This document describes the system design, data model, realtime replay protocol, AI grounding strategy, and engineering trade-offs behind **Krikbuzz Live**.

---

## 1. System Diagram

```mermaid
flowchart LR
    Client["Web Client (Vite + React PWA)\nOffline SW + localStorage cache\nVoice Ask AI + Wicket Alerts"]
    API["Express 5 REST API\n(Auth, Matches, Predictions,\nChat, Ask, Simulate)"]
    WS["Raw ws Hub (/ws)\nRoom Map + Replay Buffer\n+ 30s Heartbeat"]
    Sim["Cricket Simulator\nAlways-live 'demo' loop\n1 ball / 3s, monotonic seq"]
    AI["Gemini AI Service\n(gemini-3.5-flash-lite)\n4.5s timeout + fallbacks"]
    DB["MongoDB Atlas\nUsers, Matches, Balls,\nPredictions, ChatMessages"]

    Client -->|"REST /api/* (Bearer JWT)"| API
    Client <-->|"WS /ws?matchId=<id>&since=<seq>"| WS
    API --> DB
    API -->|"Chat moderation & Ask Q&A"| AI
    API -->|"broadcastChat"| WS
    Sim -->|"Parallel write: Ball + Match"| DB
    Sim -->|"Immediate broadcastBall (<1s)"| WS
    Sim -.->|"Async commentary & innings summary"| AI
    AI -.->|"Update Ball / Match + broadcast"| WS
    WS -->|"Replay seq > since"| DB
```

---

## 2. Realtime Replay & Non-Blocking AI Sequence

```mermaid
sequenceDiagram
    participant Fan as "Reconnecting Client"
    participant WS as "WS Hub (/ws)"
    participant DB as "MongoDB Atlas"
    participant Sim as "Simulator"
    participant AI as "Gemini AI"

    Fan->>WS: Connect /ws?matchId=demo&since=42
    Note over WS: Set client.replaying = true\n(buffer incoming live balls)
    WS->>DB: Ball.find({ matchId: 'demo', seq: { $gt: 42 } }).sort({ seq: 1 })
    Sim->>DB: Parallel Ball.create(seq: 45) + Match.save()
    Sim->>WS: broadcastBall(seq: 45) [immediate, non-blocking]
    WS-->>WS: Buffer seq: 45 in client.buffered
    DB-->>WS: Return missed balls [43, 44]
    WS-->>Fan: Send ball 43, ball 44
    WS-->>Fan: Flush buffered ball 45 (seq > lastSentSeq)
    Note over WS: Set client.replaying = false\n(live pass-through)
    Sim--)AI: Async generateBallCommentary(ball 45)
    AI--)DB: Update Ball.commentary (seq: 45)
    AI--)WS: broadcastCommentary(seq: 45, text)
    WS-->>Fan: Patch commentary on ball 45
```

---

## 3. Data Model

```mermaid
erDiagram
    USER ||--o{ PREDICTION : places
    USER ||--o{ CHAT_MESSAGE : sends
    MATCH ||--o{ BALL : contains
    MATCH ||--o{ PREDICTION : tracks
    MATCH ||--o{ CHAT_MESSAGE : hosts

    USER {
        ObjectId _id PK
        string name
        string email UK
        string passwordHash
        string role "fan | admin"
    }

    MATCH {
        ObjectId _id PK
        string matchId UK
        string title
        object teamA "name, shortName"
        object teamB "name, shortName"
        string status "upcoming | live | completed"
        number round "increments on demo loop"
        number innings "1 | 2"
        number oversLimit
        number legalBalls
        number target
        object score "runs, wickets, overs, balls"
        array inningsSummaries "G2 AI highlights"
    }

    BALL {
        ObjectId _id PK
        string matchId "UK with seq"
        number seq "monotonic int per match"
        number round "isolates demo loops"
        number innings
        number over
        number ballInOver
        number runs
        object extras "type, runs"
        boolean isWicket
        string wicketType
        string batter
        string bowler
        string commentary
    }

    PREDICTION {
        ObjectId _id PK
        string matchId "UK composite"
        ObjectId userId FK "UK composite"
        number innings "UK composite"
        number over "UK composite"
        string bucket "0-5 | 6-10 | 11+"
        number actualRuns
        number pointsAwarded "10 | 3 | 0"
        boolean scored
    }

    CHAT_MESSAGE {
        ObjectId _id PK
        string matchId
        ObjectId userId FK
        string username
        string role "fan | admin"
        string text
        date createdAt
    }
```

### Key Indexes
- `User`: unique `{ email: 1 }` (`passwordHash` has `select: false`).
- `Match`: unique `{ matchId: 1 }`.
- `Ball`: unique `{ matchId: 1, seq: 1 }`, plus `{ matchId: 1 }` and `{ round: 1 }`.
- `Prediction`: unique `{ matchId: 1, userId: 1, innings: 1, over: 1 }` (prevents double predictions atomically at the DB level).
- `ChatMessage`: `{ matchId: 1, createdAt: -1 }` (fast latest-50 chronological history).

---

## 4. Key Trade-Offs & Design Decisions

| Decision | Chosen Approach | Alternative | Why / Trade-Off |
| --- | --- | --- | --- |
| **WebSocket library** | Raw `ws` on `/ws` | Socket.IO | Lower overhead, direct contract compliance (`/ws?matchId=<id>&since=<seq>`), zero extra framing protocol. Trade-off: we write room management, replay buffering, and 30s ping/pong ourselves. |
| **Looping `demo` match** | Increment `match.round`, keep `seq` monotonic | Delete & restart `seq` at 1 | Keeps WS `?since=<lastSeq>` replay valid across loop boundaries. Scoping summaries, Ask AI, over scoring, and fresh `since=0` replay to `round` prevents mixing balls across loops (fixed the 40-over / 18-wicket bug). |
| **AI Commentary (`M6a`)** | Fire-and-forget after `broadcastBall()` | Await LLM before broadcast | Guarantees `< 1s` live fan-out (measured `209–278ms` steady-state e2e, `4–6ms` WS spread across 50 clients). Trade-off: brief fallback line replaced in place ~1–2s later via `{ type: "commentary" }`. |
| **AI Match Q&A (`M6b`)** | Deterministic stats JSON + strict LLM phrasing | Vector RAG / free-form LLM | Eliminates hallucinated math (LLM never sums runs/wickets itself) and reliably refuses out-of-scope questions. Trade-off: limited to structured match facts computed in `matchStats.js`. |
| **Chat rate limit** | In-memory sliding window (`5 / 10s` per user) | Redis sorted sets | Zero extra infra for single-node deployment; exact `429` + `Retry-After`. Trade-off: resets on restart and doesn't share state across multiple API replicas. |
| **Multi-instance scaling (`G1`)** | In-memory `rooms` Map (single process) | Redis pub/sub | Intentionally skipped per scope (`G1` optional). Scaling to 2+ WS nodes requires adding Redis pub/sub for `broadcast*`, shared rate limiting, and a single simulator worker. |
| **Client routing & icons** | Lightweight History API router + inline SVGs | `react-router-dom` + icon pack | Zero extra bundle dependencies, fast builds (~2s), crisp country flags on Windows (where Unicode flag emojis render as text). |
| **Offline PWA scorecard** | Service Worker network-first + `localStorage` `{ round, balls }` | IndexedDB | Instant cached scorecard render offline with tiny code footprint. Trade-off: capped to last 120 deliveries per match. |

---

## 5. What Breaks First at Scale

1. **In-memory WS room map (`src/ws/hub.js`)** — horizontal scaling across 2+ containers splits fan rooms. Fix: Redis pub/sub (`G1`) or managed pub/sub gateway.
2. **Single-node simulator & chat rate limiter** — running multiple replicas would emit duplicate balls and multiply rate limits. Fix: move simulator to a singleton worker with leader election and move rate limits to Redis.
3. **MongoDB Atlas free-tier write/read latency** — cold connections and mass reconnect replay storms spike p95. Fix: keep pooled connections warm, cache recent balls in Redis, and cap replay windows.
4. **Shared Gemini API quota** — commentary, chat moderation, Q&A, and innings summaries compete for one key's RPM. Fix: dedicated queue with concurrency limits, caching identical Q&A queries, and existing deterministic fallbacks.
