# BookBerry

BookBerry is a full-stack web app that analyzes thousands of real book reviews with a custom sentiment model and Gemini, turning them into interactive analytics, recommendations, and an AI reading assistant whose answers are based on the review data.

> Work in progress. See [PLAN.md](PLAN.md) for scope and progress, and [docs/decisions.md](docs/decisions.md) for engineering decisions.

## Run locally

Requirements: Docker, Node.js 22.12+, Python 3.11+.

```bash
cp .env.example .env
docker compose up -d --build
```

The backend is at http://localhost:3000. Check it with:

```bash
curl http://localhost:3000/api/health
```

Load the synthetic sample data:

```bash
cd backend
npm install
npm run db:import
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
