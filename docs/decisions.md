# Engineering Decisions

Short records of choices that are not obvious from the code.

## Phase 1 — Foundation

**Hosting: Firebase Hosting + Cloud Run + Neon.** Firebase Hosting serves the frontend for free and rewrites `/api/**` to Cloud Run, so the browser sees one origin and no CORS setup is needed. Neon provides free managed Postgres; Cloud SQL has no free tier. The app only depends on `DATABASE_URL`, so the database host can change without code changes.

**Prisma 7 with the `pg` driver adapter.** Prisma 7 requires a driver adapter. The client is generated as CommonJS with extensionless imports so it compiles with plain `tsc` and runs under Jest without extra tooling.

**TypeScript 6.0, not 7.** TypeScript 7 is the newest release, but ts-jest and typescript-eslint do not support it yet. 6.0 is the newest version both tools accept.

**Jest runs with `--experimental-vm-modules`.** Prisma 7 loads part of its runtime with a dynamic `import()`, which Jest's sandbox blocks without this Node flag. Without it, every database query fails inside tests with `ERR_VM_DYNAMIC_IMPORT_CALLBACK_MISSING_FLAG`.

**Ratings are denormalized onto `books`.** `rating_avg` and `review_count` are recomputed by the import script so the book list can sort and paginate by them with a simple indexed query instead of aggregating reviews on every request.

**Import is idempotent and reconciled.** Books are upserted by `source_id`, reviews are inserted with `skipDuplicates` on their unique `source_id`, so re-running an import never duplicates data. Every run prints how many records were read, rejected (with reasons), inserted, or already present, and fails if the counts do not add up.

**Synthetic data is labeled at the source.** Every record has a `source` field (`SYNTHETIC` or `AMAZON_2023`) stored in the database, so the UI can always say when data is not real.

**Migrations.** Locally, the backend container runs `prisma migrate deploy` on start for convenience. In production, CI runs migrations once before deploying, so multiple Cloud Run instances never race to migrate.

**Request logs exclude headers.** Logs keep only method, URL, and status code. Headers can contain tokens or personal data.

**Pub/Sub emulator deferred to Phase 3.** It is added to Docker Compose when the analysis flow first uses it, rather than running unused.

## Phase 2 — Book explorer

**Filters live in the URL.** Search, genre, rating, sort, and page are query parameters, so a filtered view can be shared or bookmarked and the Back button works. React Router's `useSearchParams` is the only state; there is no separate store.

**Search submits on Enter or the Search button.** No search-as-you-type. It avoids debounce logic and a request per keystroke, and the input stays uncontrolled.

**Semantic color tokens for theming.** Components use names like `bg-page`, `text-muted`, and `text-accent`. Light and dark mode only swap CSS variables, so components need no `dark:` variants. The theme is applied by a small inline script before React loads, so there is no flash of the wrong theme.

**Generated covers.** Books without a cover image get a typographic cover with the title and author on a muted color picked from the book id. It is marked `aria-hidden` because the title is always shown next to it.

**No retries for 4xx responses.** TanStack Query retries once on network or server errors only. A 404 will not change on retry, and retrying it delayed the "not found" page.

**Frontend tooling follows the Vite template.** The frontend uses TypeScript 7 and oxlint from the current Vite template. The backend stays on TypeScript 6 and ESLint because ts-jest and typescript-eslint do not support TypeScript 7 yet.

**nginx in Docker Compose stands in for Firebase Hosting.** It serves the built app and forwards `/api` to the backend, matching the single-origin setup in production.

**Book page is basic for now.** It shows book information only. Rating distribution, sentiment, opinions, and recommendations are added in Phase 4.

## Phase 3 — Data and ML

**Dataset: Amazon Reviews 2023, Books, streamed once.** The full Books files are about 35 GB and are ordered by reviewer, not by book, so reading only the start of them yields one or two reviews per book. The download script streams both files once and keeps about 300 books and up to 150 sampled reviews each. Hugging Face's query API does not support this dataset because it uses a custom loading script. See [data/README.md](../data/README.md) for license notes.

**Reservoir sampling per book.** Keeping the first 150 reviews would bias toward whichever reviewers appear first in the file. Reservoir sampling gives every review of a book an equal chance with fixed memory.

**Weak labels, no rating features.** Star ratings become labels (1–2 negative, 3 neutral, 4–5 positive) and are never model inputs, so the model learns from text alone.

**Splits grouped by book.** Train, validation, and test never share a book. A random split would let the model score well by memorizing book-specific words like character names, which would not hold for new books. Identical review texts are removed before splitting for the same reason.

**Model selection on validation, one look at test.** Logistic Regression and Complement Naive Bayes are each tuned on the validation set. The best of each is refit on train + validation and scored once on the test set. The model with the higher validation score is deployed. A majority-class baseline is reported for context. Complement NB is the Naive Bayes variant designed for imbalanced text classes, and Logistic Regression uses balanced class weights, because positive reviews far outnumber the others.

**One module for preprocessing.** `ml-service/app/model.py` holds text cleaning, labeling, and the pipeline. Training and serving both import it, and the TF-IDF step is inside the saved pipeline, so the service can never preprocess differently from training.

**Model versioning.** Each training run writes `models/sentiment-<UTC timestamp>/` with `model.joblib` and `metrics.json`. The service loads the newest version unless `MODEL_VERSION` pins one, and every stored prediction records the version that produced it.

**Pub/Sub push to the backend.** Imports publish batches of 50 review ids. Pub/Sub pushes each message to `POST /api/internal/analysis`, which calls the ML service and stores results. A 2xx acknowledges; anything else is retried with backoff, and after 5 attempts the message goes to a dead-letter topic with a pull subscription for inspection. Push avoids a separately running worker process.

**Idempotent analysis.** Results are keyed by `(review_id, model_version)` and inserted with `skipDuplicates`, so a re-delivered message cannot create duplicates.

**The push endpoint must be authenticated in production.** Locally the emulator sends no credentials. Before deploying, the endpoint will verify the OIDC token Pub/Sub attaches to push requests (Phase 6).

**Editions are merged.** Amazon lists editions of one book separately (hardcover, movie tie-in, large print). They are merged by title and author, ignoring bracketed edition notes, into the most-rated edition. This removed 136 of 300 downloaded entries. Without it the explorer shows duplicates, and two editions of one book could land in different splits.

**Books need at least 10 reviews.** Fewer is not enough for rating or sentiment breakdowns. 30 books were dropped, leaving 134.

**Dead-lettering checked against the emulator.** Sources disagreed on whether the Pub/Sub emulator supports dead-letter topics. A malformed message published to the local emulator was rejected 5 times and then delivered to the dead-letter subscription with its delivery count, so the local setup matches production behavior.

**nginx re-resolves the backend.** nginx resolves upstream hostnames once at startup by default. After the backend container restarted with a new IP, every API call returned 502. It now resolves through Docker's DNS on each request (cached 10 seconds).

**ML service on host port 8001.** Port 8000 was taken by another local project. Inside Docker the service still listens on 8000.

## Phase 4 — Analytics and recommendations

**Recommendations are precomputed offline.** `ml-service/training/recommend.py` scores every pair of books from three signals: TF-IDF of title and description (0.4), TF-IDF of all review text per book (0.4), and genre overlap (0.2). The top 6 matches per book are imported into `book_similarities`. With about a hundred books the whole job takes seconds, and serving them is a plain database read. An API endpoint for this would add a service call to every page view without any benefit.

**Every match explains itself.** Each recommendation stores the shared genres and the review terms both books' readers use most, such as "goes missing" or "psychological thrillers". Words from either book's title or author are excluded, because reviewers often name the book or compare it to others. An early version split titles on spaces, so "Train:" did not match "train" and leaked into explanations; titles are now split into words with a regex.

**Edition merging uses the main title only.** Amazon's author field sometimes names a translator or contributor, so two editions of _The Diary of a Young Girl_ had different authors. Editions now merge on the title before any colon or bracket, with words like "Deluxe Edition" removed. Two near-duplicates remain (_Harry Potter and the Cursed Child_ "Parts One and Two" vs "Parts 1 & 2", and "Anne Frank: The Diary of a Young Girl"). Catching those needs fuzzy matching, which is not worth the code for two books.

**Retrained after merging.** Stricter merging moved some editions that had been split across train and test. The retrained model scored 0.895 accuracy and 0.628 macro F1, against 0.890 and 0.629 before, so the earlier leakage was not inflating results. The old model was removed.

**Analytics are SQL, scoped once.** `src/analytics.ts` holds each aggregation once, and takes a scope: all reviews, one genre, or one book. The dashboard and book page call the same functions with different scopes. Sentiment always uses the newest model version, so results never mix versions.

**The genre chart drills down.** Without a filter it compares main genres. With a genre selected it compares that genre's subgenres, so the chart never shows a single bar.

**Top rated needs 50 reviews.** Otherwise a book with one 5-star review would lead the list.

**Chart colors were validated, not picked by eye.** Colors were checked with a palette validator for colorblind separation, lightness, and contrast in both modes. Single-series charts use a stronger green than the brand accent, which read as gray. Sentiment uses blue (positive) and red (negative) around a gray midpoint, which stays distinguishable for red-green colorblind readers where green vs red would not. The dark-mode gray was lightened after the first choice failed the colorblind check against red.

**Every chart has a table view.** No value depends on color or hover alone. The sentiment bar also carries an accessible text summary and prints percentages inside blocks wide enough to fit them.

**Charts are mostly HTML.** Only the reviews-per-year chart needs axes, so only it uses Recharts. Horizontal bars and the sentiment bar are styled HTML, which is simpler to make accessible and responsive.

**Chart pages load on demand.** Recharts is about 400 kB. The book and dashboard pages are lazy-loaded, so the explorer does not download it.

**Low-confidence predictions are flagged.** Reviews whose predicted sentiment has confidence below 0.6 show a "Low confidence" tag, so readers know to check the text. This is the human-oversight part of the ML feature.

## Phase 5 — dropped

**LLM features were dropped.** Gemini opinion mining, AI-written book summaries, and a reading assistant were planned. They were dropped before any code was written to keep the project focused on the parts it already does well: the data pipeline, the trained model, event-driven processing, and analytics. A deciding factor was the Gemini free tier, whose daily limits for Flash models were as low as about 20 requests in late 2026, which makes a reliable public demo hard without paying. The "frequently discussed topics" chart depended on opinion mining and was dropped with it.

## Phase 6 — Ship

**Pub/Sub push is authenticated by token, not by a private service.** The backend must be public for the website, so `/api/internal` checks the OIDC token Pub/Sub attaches to each push: signed by Google, with the configured audience, issued to the push service account. In production the backend refuses to start without these settings, so it cannot run open by accident. The only exception is when it talks to the local Pub/Sub emulator, which cannot sign tokens; then the check is skipped. (This rule was first tied to NODE_ENV alone, which broke the local Docker setup, since the image sets NODE_ENV=production.)

**The ML service is private.** On Cloud Run it requires authentication. The backend's service account has the invoker role and attaches an identity token to each call.

**A fixed audience string.** The push token audience is `bookberry-analysis-push`, not the backend URL, so it is known before the first deploy.

**Deploys are manual.** The deploy workflow runs only from the Actions tab, uses Workload Identity Federation instead of stored keys, and targets a `production` environment that can require approval. CI runs on every push and pull request.

**Migrations run once, before the new backend.** CI runs `prisma migrate deploy` with Neon's direct connection, then deploys. The app uses the pooled connection.

**Cost limits are part of the config.** Both Cloud Run services scale to zero and cap at 2 instances.
