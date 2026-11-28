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
