# Deployment

> **Status:** deployed and verified on 2026-11-28 by following these steps. The notes marked **Gotcha** describe problems hit on that first deploy.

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
  sts.googleapis.com iam.googleapis.com firebasehosting.googleapis.com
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

**Gotcha:** a new service account can take up to a minute to become visible. If the role bindings fail with `Service account ... does not exist`, wait and run the loop again.

### 3. Database (Neon)

Create a Neon project in a US region. In the console, **Connect** shows the connection string. Turn **Connection pooling** on for the **pooled** one (host contains `-pooler`, used by the app) and off for the **direct** one (used for migrations and imports).

**Gotcha:** Neon hides the password in that dialog until you click **Show password**. A URL copied while the password is hidden contains a placeholder, and the database rejects it: Prisma reports `P1000` (authentication failed) or `P1001` (can't reach server). Reveal the password before copying.

Enter the URL at a hidden prompt, so it stays out of shell history. The line printed before saving should read `starts: postgresql://` and show a password length of about 16:

```bash
read -rsp "Pooled URL: " U && echo && echo "starts: ${U:0:13}  pw length: $(echo "$U" | sed -E 's#^[^:]+://[^:]+:([^@]*)@.*#\1#' | tr -d '\n' | wc -c)" \
  && printf %s "$U" | gcloud secrets create bookberry-database-url --data-file=- ; unset U
gcloud secrets add-iam-policy-binding bookberry-database-url \
  --member="serviceAccount:bookberry-backend@PROJECT_ID.iam.gserviceaccount.com" \
  --role=roles/secretmanager.secretAccessor
```

### 4. GitHub → Google Cloud without keys

Set up Workload Identity Federation, so GitHub Actions can sign in as `github-deploy` without a stored key. Replace `OWNER/REPO` with the repository's full name. (Background: https://github.com/google-github-actions/auth#workload-identity-federation-through-a-service-account)

```bash
PROJECT_NUMBER=$(gcloud projects describe PROJECT_ID --format='value(projectNumber)')

gcloud iam workload-identity-pools create github --location=global
gcloud iam workload-identity-pools providers create-oidc github --location=global \
  --workload-identity-pool=github --issuer-uri=https://token.actions.githubusercontent.com \
  --attribute-mapping="google.subject=assertion.sub,attribute.repository=assertion.repository" \
  --attribute-condition="assertion.repository=='OWNER/REPO'"
gcloud iam service-accounts add-iam-policy-binding github-deploy@PROJECT_ID.iam.gserviceaccount.com \
  --role=roles/iam.workloadIdentityUser \
  --member="principalSet://iam.googleapis.com/projects/$PROJECT_NUMBER/locations/global/workloadIdentityPools/github/attribute.repository/OWNER/REPO"
```

**Gotcha:** if the last command fails with `PERMISSION_DENIED ... (or it may not exist)`, check the service account's address. A shell variable that is empty in a new terminal produces an address with no project in it, and Google reports that as a permission error.

Then set up the GitHub repository:

```bash
gh variable set GCP_PROJECT_ID --body PROJECT_ID
gh variable set GCP_WORKLOAD_IDENTITY_PROVIDER \
  --body "projects/$PROJECT_NUMBER/locations/global/workloadIdentityPools/github/providers/github"
gh api -X PUT repos/OWNER/REPO/environments/production

# Neon direct URL (pooling off, password shown), entered at a hidden prompt
read -rsp "Direct URL: " U && echo && echo "starts: ${U:0:13}  pw length: $(echo "$U" | sed -E 's#^[^:]+://[^:]+:([^@]*)@.*#\1#' | tr -d '\n' | wc -c)" \
  && printf %s "$U" | gh secret set DATABASE_DIRECT_URL ; unset U
```

The `production` environment can also require reviewers, so each deploy needs approval.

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

On the first deploy, one batch of 50 failed while the ML service was still starting up. To queue every review that still has no result, run this from `backend/` with the same variables as the import:

```bash
PUBSUB_EMULATOR_HOST= GCP_PROJECT_ID=PROJECT_ID DATABASE_URL='DIRECT_CONNECTION_STRING' npm run analysis:enqueue
```

Once those reviews have results, remove the old messages with `gcloud pubsub subscriptions pull review-analysis-dlq-sub --auto-ack --limit 10`.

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
