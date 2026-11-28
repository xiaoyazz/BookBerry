# BookBerry

BookBerry is a full-stack web app that analyzes thousands of real book reviews with a custom sentiment model and Gemini, turning them into interactive analytics, recommendations, and an AI reading assistant whose answers are based on the review data.

> Work in progress. See [PLAN.md](PLAN.md) for scope and progress, and [docs/decisions.md](docs/decisions.md) for engineering decisions.

## Run locally

Requirements: Docker, Node.js 22.12+, Python 3.12+.

```bash
cp .env.example .env
docker compose up -d --build
```

| Service          | URL                              |
| ---------------- | -------------------------------- |
| App              | http://localhost:8080            |
| Backend API      | http://localhost:3000/api/health |
| ML service       | http://localhost:8001/health     |
| Pub/Sub emulator | localhost:8085                   |

### Load data

Quick start with the synthetic sample (invented data, clearly labeled):

```bash
cd backend && npm install && npm run db:import
```

Or the real Amazon Books subset (streams about 35 GB once; see [data/README.md](data/README.md)):

```bash
python3 -m venv .venv && .venv/bin/pip install -r ml-service/requirements-dev.txt
.venv/bin/python data/scripts/download_amazon.py
.venv/bin/python data/scripts/process_amazon.py
cd backend && npm run db:import -- ../data/processed
```

Importing queues every new review on Pub/Sub. The backend receives each job, gets predictions from the ML service, and stores them.

## Sentiment model

Logistic Regression on TF-IDF features, trained on star ratings as weak labels with book-grouped splits. On held-out books: accuracy 0.890 and macro F1 0.629, against 0.870 and 0.310 for always predicting "positive". Full results, including where it struggles: [docs/sentiment-model.md](docs/sentiment-model.md).

Retrain:

```bash
cd ml-service
../.venv/bin/python -m training.train --data ../data/processed/reviews.jsonl
../.venv/bin/python -m pytest
```

## Backend development

```bash
cd backend
npm run dev         # start with reload (needs Postgres from docker compose)
npm test            # Jest tests (uses the local Postgres)
npm run lint
npm run typecheck
npm run db:migrate  # create and apply a migration after editing prisma/schema.prisma
```

## Frontend development

```bash
cd frontend
npm install
npm run dev         # http://localhost:5173, proxies /api to the backend on port 3000
npm test            # Vitest component tests
npm run lint
npm run typecheck
```
