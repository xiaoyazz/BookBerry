# BookBerry

BookBerry is a full-stack web app that analyzes 20,000 real book reviews with a custom sentiment model, turning them into interactive analytics and explained book recommendations.

![Dashboard](docs/screenshots/dashboard.png)

## Features

- **Explore books:** search by title or author, filter by genre and rating, sort, and paginate. Filters live in the URL, so any view can be shared.
- **Analytics dashboard:** totals, predicted sentiment, star ratings, reviews per year, a genre comparison that drills into subgenres, and top-rated books, all scoped by one genre filter.
- **Book pages:** sentiment and rating breakdowns, review trends, reviews filterable by predicted sentiment, and similar books with the reason for each match.
- **A trained sentiment model:** TF-IDF + Logistic Regression, evaluated on books it never saw, with honest results against a baseline ([report](docs/sentiment-model.md)).
- **Event-driven analysis:** imported reviews are queued on Pub/Sub and analyzed by the ML service, with retries, a dead-letter queue, and idempotent writes.
- **Human oversight of predictions:** low-confidence labels are flagged so readers check the text, and every chart has a table view.

| Explore                                   | Book page                               |
| ----------------------------------------- | --------------------------------------- |
| ![Explore](docs/screenshots/explorer.png) | ![Book page](docs/screenshots/book.png) |

## Tech stack

| Layer          | Technology                                                                       |
| -------------- | -------------------------------------------------------------------------------- |
| Frontend       | React 19, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, Recharts |
| Backend        | Node.js, Express 5, TypeScript, Prisma 7, PostgreSQL, Zod, Pino                  |
| ML service     | Python, FastAPI, scikit-learn, pandas, joblib                                    |
| Messaging      | Google Cloud Pub/Sub (emulator locally)                                          |
| Testing        | Jest + Supertest, Vitest + Testing Library, Pytest                               |
| Infrastructure | Docker Compose, GitHub Actions, Cloud Run, Firebase Hosting, Neon Postgres       |

## Architecture

```mermaid
flowchart LR
  Browser --> Frontend[React app]
  Browser -->|/api| Backend[Express API]
  Backend --> DB[(PostgreSQL)]
  Import[Import script] --> DB
  Import -->|review ids| Topic[[Pub/Sub topic]]
  Topic -->|push, retried| Backend
  Topic -.->|after 5 failures| DLQ[[Dead-letter topic]]
  Backend -->|/predict| ML[FastAPI ML service]
```

- The frontend only talks to the backend under `/api` (nginx locally, a Firebase Hosting rewrite in production), so there is one origin and no CORS.
- The backend owns the database. The ML service is stateless: it loads a versioned model and returns predictions.
- Importing reviews publishes batches of review ids. Pub/Sub pushes each batch to the backend, which calls the ML service and stores results keyed by review and model version, so re-delivered messages never create duplicates.
- Recommendations are computed offline from descriptions, genres, and review text, and stored with their explanations.

## Run locally

Requirements: Docker, Node.js 22.12+, Python 3.12+.

```bash
cp .env.example .env
docker compose up -d --build
cd backend && npm install && npm run db:import    # synthetic sample data
```

| Service          | URL                              |
| ---------------- | -------------------------------- |
| App              | http://localhost:8080            |
| Backend API      | http://localhost:3000/api/health |
| ML service       | http://localhost:8001/health     |
| Pub/Sub emulator | localhost:8085                   |

The sample data is invented and labeled "Synthetic" in the app. To use the real Amazon Books subset (streams about 35 GB once and keeps about 15 MB), follow [data/README.md](data/README.md):

```bash
python3 -m venv .venv && .venv/bin/pip install -r ml-service/requirements-dev.txt
.venv/bin/python data/scripts/download_amazon.py
.venv/bin/python data/scripts/process_amazon.py
(cd ml-service && ../.venv/bin/python -m training.recommend --data ../data/processed)
cd backend && npm run db:import -- ../data/processed
```

### Development

```bash
cd backend && npm run dev       # API with reload; needs Postgres from Docker Compose
cd frontend && npm run dev      # http://localhost:5173, proxies /api to port 3000
```

Each package has `test`, `lint`, `typecheck`, and `format:check` scripts. ML tests run with `cd ml-service && ../.venv/bin/python -m pytest`.

## API

| Method | Path                       | Description                                                                                                            |
| ------ | -------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| GET    | `/api/health`              | Service and database status                                                                                            |
| GET    | `/api/books`               | List books. Query: `search`, `genre`, `minRating`, `sort` (`rating`, `reviews`, `title`, `newest`), `page`, `pageSize` |
| GET    | `/api/books/genres`        | Genres with book counts. `?main=true` for main genres only                                                             |
| GET    | `/api/books/:id`           | One book                                                                                                               |
| GET    | `/api/books/:id/analytics` | Rating distribution, sentiment, reviews per year, similar books                                                        |
| GET    | `/api/books/:id/reviews`   | Reviews with predicted sentiment. Query: `sentiment`, `sort` (`helpful`, `recent`), `page`                             |
| GET    | `/api/analytics`           | Dashboard data. Query: `genre`                                                                                         |
| POST   | `/api/internal/analysis`   | Pub/Sub push endpoint. Requires a Google-signed token in production                                                    |

ML service: `GET /health` and `POST /predict` with `{ "texts": ["..."] }`, returning a label and confidence per text.

Invalid input returns `400` with the failing fields; unknown routes and records return `404`; all errors are JSON.

## Sentiment model

Star ratings are weak labels (1–2 negative, 3 neutral, 4–5 positive) and never model inputs. Splits are grouped by book, so test books are unseen.

| Model (test set, 16 unseen books)  |  Accuracy |  Macro F1 |
| ---------------------------------- | --------: | --------: |
| **Logistic Regression (deployed)** | **0.895** | **0.628** |
| Complement Naive Bayes             |     0.888 |     0.596 |
| Always predict "positive"          |     0.868 |     0.310 |

Positive reviews are recognized well (F1 0.955), negative fairly (0.619), and neutral poorly (0.308). Three-star reviews are often mixed, and they are only 5% of the data. Full results: [docs/sentiment-model.md](docs/sentiment-model.md).

## Testing and CI

- **Backend:** 25 Jest tests against a real Postgres: API behavior, validation, idempotent analysis, push authentication, analytics math.
- **Frontend:** 12 Vitest tests: components, filters, empty and error states, table views.
- **ML:** 14 Pytest tests: preprocessing, leakage-free splits, the API, and recommendations.

[GitHub Actions](.github/workflows/ci.yml) runs formatting, lint, typecheck, tests, and builds for every service, and builds the Docker images, on every push and pull request.

## Deployment

Designed for Cloud Run (backend and a private ML service), Firebase Hosting (frontend), Neon (Postgres), and Pub/Sub with authenticated push. The [deploy workflow](.github/workflows/deploy.yml) is manual, and [docs/deployment.md](docs/deployment.md) has the one-time setup. **Not deployed yet.**

## Data and licensing

Review data comes from **Amazon Reviews 2023** (Hou et al., McAuley Lab, UC San Diego, [arXiv:2403.03952](https://arxiv.org/abs/2403.03952)). It is published for research without an explicit license, and BookBerry uses it as a non-commercial portfolio project with attribution. Raw and processed data are never committed: they are downloaded by script. Reviewer identifiers are dropped during processing. Screenshots show book covers served from Amazon's CDN.

## Documentation

- [docs/decisions.md](docs/decisions.md): engineering decisions and trade-offs, phase by phase
- [docs/ai-assisted-development.md](docs/ai-assisted-development.md): how this project was built with an AI coding agent, including what it got wrong
- [docs/sentiment-model.md](docs/sentiment-model.md): model evaluation
- [docs/deployment.md](docs/deployment.md): deployment guide
- [data/README.md](data/README.md): dataset and pipeline

## Known limitations

- **Neutral sentiment is weak** (F1 0.31). A single label per review cannot represent mixed opinions.
- **106 books.** The download keeps the 30 most-rated books per genre; merging editions and dropping thin books leaves 106. Two near-duplicate editions remain.
- **Recommendations are content-based only**, with no user behavior. Explanations come from shared review terms, which are occasionally odd (for example "potato" linking two novels).
- **Bestseller bias.** Popular books skew positive, so 85% of reviews are positive.
- **Search is a simple case-insensitive match** on title and author, not full-text search.
- **Not deployed yet.** The deployment guide has not been run.
- **`npm audit` findings** remain in development tooling (Jest dependencies and a library used by the Prisma CLI). None run while the app serves requests, and the suggested fixes are major-version downgrades.
