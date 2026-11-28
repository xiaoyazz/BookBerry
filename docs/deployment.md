# Deployment

> **Status:** written and checked for consistency with the code, but **not run yet**. No cloud resources exist. Expect to adjust details on the first real deploy.

## Target

```
Browser ──> Firebase Hosting (React build)
              │  /api/** rewrite
              ▼
          Cloud Run: bookberry-backend (public; checks tokens on /api/internal)
              │  identity token
              ▼
          Cloud Run: bookberry-ml (private)

          Neon Postgres  <── backend (pooled URL), migrations (direct URL)
          Pub/Sub: review-analysis ──push + OIDC token──> backend /api/internal/analysis
                   review-analysis-dlq <── after 5 failed deliveries
```

| Piece               | Service                                   | Cost at demo traffic                       |
| ------------------- | ----------------------------------------- | ------------------------------------------ |
| Frontend            | Firebase Hosting                          | Free tier                                  |
| Backend, ML service | Cloud Run, scale to zero, max 2 instances | Expected within the free monthly allowance |
| Database            | Neon free tier                            | Free                                       |
| Queue               | Pub/Sub                                   | Free tier                                  |
| Images              | Artifact Registry                         | Small storage charge beyond 0.5 GB         |

Cloud Run requires the **Blaze (pay-as-you-go)** plan, so a billing account is needed. Set a budget alert before deploying (step 9).

## One-time setup

Replace `PROJECT_ID` with your project's id. Region is `us-central1` everywhere; it must match `firebase.json`.

### 1. Project and APIs

Create a Firebase project (this also creates the Google Cloud project), upgrade it to Blaze, then:

```bash
gcloud config set project PROJECT_ID
gcloud services enable run.googleapis.com artifactregistry.googleapis.com \
  pubsub.googleapis.com secretmanager.googleapis.com iamcredentials.googleapis.com \
  firebasehosting.googleapis.com
gcloud artifacts repositories create bookberry --repository-format=docker --location=us-central1
```

### 2. Service accounts

| Account                 | Used by                         | Needs                                           |
| ----------------------- | ------------------------------- | ----------------------------------------------- |
| `bookberry-backend`     | backend at runtime              | read the database secret; invoke the ML service |
| `bookberry-ml`          | ML service at runtime           | nothing                                         |
| `bookberry-pubsub-push` | identity in Pub/Sub push tokens | nothing; the backend checks the token's email   |
| `github-deploy`         | the Deploy workflow             | deploy Cloud Run, push images, deploy Hosting   |

```bash
for sa in bookberry-backend bookberry-ml bookberry-pubsub-push github-deploy; do
  gcloud iam service-accounts create "$sa"
done

for role in roles/run.admin roles/artifactregistry.writer roles/iam.serviceAccountUser roles/firebasehosting.admin; do
  gcloud projects add-iam-policy-binding PROJECT_ID \
    --member="serviceAccount:github-deploy@PROJECT_ID.iam.gserviceaccount.com" --role="$role"
done
```

### 3. Database (Neon)

Create a Neon project in a US region. Copy two connection strings: the **pooled** one (for the app) and the **direct** one (for migrations and imports).

```bash
printf %s 'POOLED_CONNECTION_STRING' | gcloud secrets create bookberry-database-url --data-file=-
gcloud secrets add-iam-policy-binding bookberry-database-url \
  --member="serviceAccount:bookberry-backend@PROJECT_ID.iam.gserviceaccount.com" \
  --role=roles/secretmanager.secretAccessor
```

### 4. GitHub → Google Cloud without keys

Set up Workload Identity Federation for the repository and allow it to impersonate `github-deploy`, following the official guide: https://github.com/google-github-actions/auth#workload-identity-federation-through-a-service-account

Then in the GitHub repository settings:

- **Variables:** `GCP_PROJECT_ID`, `GCP_WORKLOAD_IDENTITY_PROVIDER` (the provider's full resource name)
- **Secrets:** `DATABASE_DIRECT_URL` (Neon direct connection string)
- **Environment:** `production` (optionally with required reviewers, so deploys need approval)

### 5. First deploy

Run **Actions → Deploy → Run workflow**. It builds and pushes both images, runs migrations, deploys the ML service and backend to Cloud Run, then builds and deploys the frontend to Firebase Hosting.

Then let the backend call the private ML service:

```bash
gcloud run services add-iam-policy-binding bookberry-ml --region=us-central1 \
  --member="serviceAccount:bookberry-backend@PROJECT_ID.iam.gserviceaccount.com" \
  --role=roles/run.invoker
```

### 6. Pub/Sub

```bash
BACKEND_URL=$(gcloud run services describe bookberry-backend --region=us-central1 --format='value(status.url)')
PROJECT_NUMBER=$(gcloud projects describe PROJECT_ID --format='value(projectNumber)')
PUBSUB_AGENT="serviceAccount:service-$PROJECT_NUMBER@gcp-sa-pubsub.iam.gserviceaccount.com"

gcloud pubsub topics create review-analysis
gcloud pubsub topics create review-analysis-dlq
gcloud pubsub subscriptions create review-analysis-dlq-sub --topic=review-analysis-dlq

gcloud pubsub subscriptions create review-analysis-push --topic=review-analysis \
  --push-endpoint="$BACKEND_URL/api/internal/analysis" \
  --push-auth-service-account="bookberry-pubsub-push@PROJECT_ID.iam.gserviceaccount.com" \
  --push-auth-token-audience=bookberry-analysis-push \
  --ack-deadline=60 --min-retry-delay=5s --max-retry-delay=60s \
  --dead-letter-topic=review-analysis-dlq --max-delivery-attempts=5

# Pub/Sub's own service agent forwards failed messages to the dead-letter topic.
gcloud pubsub topics add-iam-policy-binding review-analysis-dlq --member="$PUBSUB_AGENT" --role=roles/pubsub.publisher
gcloud pubsub subscriptions add-iam-policy-binding review-analysis-push --member="$PUBSUB_AGENT" --role=roles/pubsub.subscriber
```

The audience `bookberry-analysis-push` and the push service account must match `PUBSUB_PUSH_AUDIENCE` and `PUBSUB_PUSH_SERVICE_ACCOUNT` in the Deploy workflow. The backend rejects push requests whose token does not match (see `backend/src/auth/pubsubPush.ts`).

### 7. Load data

From your machine, with the processed data from [data/README.md](../data/README.md):

```bash
gcloud auth application-default login
cd backend
PUBSUB_EMULATOR_HOST= GCP_PROJECT_ID=PROJECT_ID DATABASE_URL='DIRECT_CONNECTION_STRING' \
  npm run db:import -- ../data/processed
```

The import publishes analysis jobs to the real `review-analysis` topic, and Pub/Sub pushes them to the deployed backend. Check progress with `SELECT count(*) FROM review_sentiments;` in the Neon console. Failed jobs land in `review-analysis-dlq-sub`.

### 8. Check

- Open `https://PROJECT_ID.web.app` and the dashboard.
- `curl https://PROJECT_ID.web.app/api/health` returns `{"status":"ok","database":"ok"}`.
- `curl -X POST https://PROJECT_ID.web.app/api/internal/analysis` returns **401** (no token).

### 9. Budget alert

In the Cloud console: **Billing → Budgets & alerts → Create budget**, for example $5 per month with alerts at 50%, 90% and 100%. A budget alert notifies you but does not stop spending.

## Later deploys

Run the Deploy workflow again. Migrations run before the new backend goes live.

## Tear down

Delete the Cloud Run services, Pub/Sub topics and subscriptions, the Artifact Registry repository and the secret, or shut down the whole project in the Cloud console. Delete the Neon project separately.
