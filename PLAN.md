# BookBerry — Implementation Plan

AI-powered book review analytics: explore books, see what readers think, get recommendations, and ask an AI assistant grounded in real review data.

## Guiding principles

- Simple, readable code. No abstraction until it is needed twice.
- Everything runs locally with `docker compose up`, with no paid service required.
- AI features are optional. Without a Gemini API key the app still works and hides AI sections.
- Real metrics only. Model scores come from actual evaluation runs.
- Small, reviewable steps. Pause after each phase for review.

## Stack

| Layer      | Choice                                                                          |
| ---------- | ------------------------------------------------------------------------------- |
| Frontend   | React, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, Recharts   |
| Backend    | Node.js, Express, TypeScript, Prisma, PostgreSQL, Zod                           |
| ML service | Python, FastAPI, pandas, scikit-learn, joblib                                   |
| AI         | Gemini (Google Gen AI SDK): opinion mining and reading assistant                |
| Messaging  | Google Cloud Pub/Sub (local emulator in Docker Compose)                         |
| Tests      | Vitest (frontend), Jest + Supertest (backend), Pytest (ML)                      |
| Hosting    | Firebase Hosting (frontend), Cloud Run (backend, ML service), Neon (PostgreSQL) |
| CI/CD      | GitHub Actions                                                                  |

## Architecture

```
Browser ──> Firebase Hosting (React)
              │  /api/** rewrite
              ▼
          Cloud Run: backend (Express) ──> PostgreSQL
              │            ▲
              │            │ push subscription
              ▼            │
          Cloud Run: ml-service   Pub/Sub topic: review-analysis
              (FastAPI /predict)       (+ dead-letter topic)
              │
          Gemini API (optional)
```

- The frontend only talks to the backend. Firebase Hosting rewrites `/api/**` to Cloud Run, so there is one origin and no CORS.
- The backend owns the database (Prisma schema is the single source of truth).
- The ML service is stateless: it loads a versioned model file and serves predictions.
- Review analysis is event driven: importing reviews publishes jobs to Pub/Sub. Pub/Sub pushes each job to a backend endpoint, which calls the ML service (and Gemini if configured) and stores the result.
- Processing is idempotent: results are keyed by `(review_id, model_version)`, so retries never duplicate work or cost. Failed jobs go to a dead-letter topic.

## Data

- Source: Amazon Reviews 2023 (Books), via a download script. Raw data is never committed. License and redistribution terms are verified and documented before use.
- Start with ~10k–50k reviews across a few hundred books.
- A small, clearly labeled synthetic sample ships with the repo for tests and first-run demos.
- Pipeline: load → validate → dedupe → drop personal identifiers → normalize → import → analyze → aggregate.
- Each run ends with a reconciliation report: rows read, rejected (with reasons), imported, analyzed. Counts must add up.

## Machine learning

- Sentiment: positive / neutral / negative. Star ratings are used only as weak labels (1–2 negative, 3 neutral, 4–5 positive), never as input features.
- Preprocessing, TF-IDF, Logistic Regression vs Naive Bayes, split by book to avoid leakage.
- Report accuracy, precision, recall, F1, and a confusion matrix from the actual run, saved to `ml-service/models/<version>/metrics.json`.
- Recommendations: TF-IDF on description + genres + frequent review terms, cosine similarity. Precomputed in the pipeline and stored in the database with scores and a short explanation.

## AI features (Gemini, optional)

- Opinion mining: for a capped sample of reviews per book, extract `{aspect, sentiment, evidence}` for plot, characters, writing style, pacing, ending, world-building, emotional impact. Stored and aggregated, never recomputed.
- Every AI opinion links back to the review text it came from. Low-confidence predictions are flagged.
- Reading assistant: retrieve the book's stored analysis plus relevant reviews (Postgres full-text search), then answer with citations. Say when the data does not support an answer.

## Repository layout

```
BookBerry/
├── frontend/
├── backend/
├── ml-service/
├── data/
│   ├── scripts/
│   └── samples/
├── docs/
├── .github/workflows/
├── docker-compose.yml
├── firebase.json
├── .env.example
└── README.md
```

## Phases

- [x] **Phase 1 — Foundation:** repo setup, Docker Compose (Postgres, backend), Prisma schema, synthetic sample data, import script with reconciliation, health check.
- [x] **Phase 2 — Book explorer:** books API (search, filter, sort, pagination), frontend layout, book cards, basic book page, light/dark mode.
- [x] **Phase 3 — Data and ML:** Amazon dataset pipeline with reconciliation, model training and evaluation ([results](docs/sentiment-model.md)), FastAPI `/predict`, Pub/Sub analysis flow with dead-letter topic.
- [x] **Phase 4 — Analytics:** dashboard with genre filter, book detail page (sentiment, ratings, trends, reviews with confidence flags), content-based recommendations with explanations. Frequently discussed topics move to Phase 5 (from opinion mining).
- [ ] **Phase 5 — AI:** Gemini opinion mining and reading assistant.
- [ ] **Phase 6 — Ship:** test pass, README, AI development notes, GitHub Actions, Cloud Run + Firebase deployment config, Pub/Sub push authentication (verify OIDC token on `/api/internal`).

Each phase ends with tests and builds passing, a quality review, this checklist updated, and decisions recorded in `docs/decisions.md`.

## Out of scope

Kubernetes, Redis, user accounts, writing reviews in the app, real-time updates.

## Needs approval before doing

Creating or deploying any cloud resource, adding any paid service, deleting data, or changing the architecture above.
