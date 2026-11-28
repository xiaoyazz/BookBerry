import { Link } from 'react-router';

const GITHUB_PROFILE = 'https://github.com/xiaoyazz';
const REPOSITORY = 'https://github.com/xiaoyazz/BookBerry';

const features = [
  {
    title: 'Explore books',
    text: 'Search by title or author, filter by genre and rating, and sort. Filters live in the URL, so any view can be shared.',
  },
  {
    title: 'Analytics dashboard',
    text: 'Totals, predicted sentiment, star ratings, reviews per year and a genre comparison, all scoped by one genre filter.',
  },
  {
    title: 'Book insights',
    text: 'Each book shows its sentiment and rating breakdown, review trends, and reviews you can filter by predicted sentiment.',
  },
  {
    title: 'Explained recommendations',
    text: 'Similar books are matched on descriptions, genres and review text, and each match says why it was suggested.',
  },
  {
    title: 'A trained sentiment model',
    text: 'TF-IDF and logistic regression, evaluated on books it never saw during training and compared against a baseline.',
  },
  {
    title: 'Honest predictions',
    text: 'Low-confidence labels are flagged so readers check the review text, and every chart has a table view.',
  },
];

const stack = [
  { layer: 'Frontend', tech: 'React 19, TypeScript, Vite, Tailwind CSS, TanStack Query, Recharts' },
  { layer: 'Backend', tech: 'Node.js, Express 5, TypeScript, Prisma, PostgreSQL, Zod' },
  { layer: 'ML service', tech: 'Python, FastAPI, scikit-learn, pandas' },
  { layer: 'Messaging', tech: 'Google Cloud Pub/Sub with retries and a dead-letter queue' },
  { layer: 'Testing', tech: 'Vitest, Testing Library, Jest, Supertest, Pytest' },
  {
    layer: 'Infrastructure',
    tech: 'Docker, GitHub Actions, Cloud Run, Firebase Hosting, Neon Postgres',
  },
];

const pipeline = [
  'Real reviews from the Amazon Reviews 2023 dataset are cleaned and imported into PostgreSQL.',
  'The import queues batches of review ids on Pub/Sub, which pushes each batch to the backend.',
  'The backend sends the reviews to the ML service and stores each prediction once per model version, so a repeated delivery never creates duplicates.',
  'The app reads the results through a typed API and turns them into charts, insights and recommendations.',
];

const modelFacts = [
  {
    term: 'Algorithm',
    detail:
      'Multinomial logistic regression (scikit-learn), C = 8.0, with balanced class weights so the rarer negative and neutral reviews count. Chosen over Complement Naive Bayes on validation macro F1.',
  },
  {
    term: 'Features',
    detail: 'TF-IDF on words and word pairs (unigrams and bigrams) from the cleaned review text.',
  },
  {
    term: 'Labels',
    detail:
      'Taken from star ratings: 1–2 negative, 3 neutral, 4–5 positive. Ratings themselves are not model inputs.',
  },
  {
    term: 'Evaluation',
    detail:
      'Train, validation and test splits grouped by book, so the test set only contains books the model never saw.',
  },
  {
    term: 'Test results',
    detail:
      '0.895 accuracy and 0.628 macro F1, against 0.868 and 0.310 for always predicting “positive”.',
  },
];

const linkClass = 'text-accent underline underline-offset-4 hover:no-underline';

export function AboutPage() {
  return (
    <article className="max-w-3xl space-y-12">
      <header>
        <h1 className="font-serif text-3xl">About BookBerry</h1>
        <p className="mt-4 text-lg leading-relaxed">
          BookBerry is a full-stack portfolio project that analyzes about 20,000 real book reviews
          with a custom sentiment model, and turns them into interactive analytics and explained
          book recommendations.
        </p>
        <p className="mt-3 leading-relaxed text-muted">
          It was built to show the whole path from raw data to a deployed product: a data pipeline,
          a trained and evaluated model, an event-driven backend, a tested React frontend, and
          automated deployment to Google Cloud.
        </p>
      </header>

      <section aria-labelledby="features-heading">
        <h2 id="features-heading" className="font-serif text-2xl">
          Key features
        </h2>
        <ul className="mt-4 grid gap-4 sm:grid-cols-2">
          {features.map((f) => (
            <li key={f.title} className="rounded-lg border border-line bg-surface p-4">
              <h3 className="font-medium">{f.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted">{f.text}</p>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm">
          <Link to="/" className={linkClass}>
            Explore books
          </Link>{' '}
          or open the{' '}
          <Link to="/dashboard" className={linkClass}>
            dashboard
          </Link>
          .
        </p>
      </section>

      <section aria-labelledby="pipeline-heading">
        <h2 id="pipeline-heading" className="font-serif text-2xl">
          How it works
        </h2>
        <ol className="mt-4 list-decimal space-y-2 pl-5 leading-relaxed">
          {pipeline.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="model-heading">
        <h2 id="model-heading" className="font-serif text-2xl">
          The machine-learning models
        </h2>
        <p className="mt-4 leading-relaxed">
          Each review gets a sentiment label (positive, neutral or negative) from a classifier
          trained on about 19,700 reviews.
        </p>
        <dl className="mt-4 divide-y divide-line rounded-lg border border-line bg-surface">
          {modelFacts.map((f) => (
            <div key={f.term} className="grid gap-1 px-4 py-3 sm:grid-cols-[9rem_1fr] sm:gap-4">
              <dt className="text-sm font-medium">{f.term}</dt>
              <dd className="text-sm text-muted">{f.detail}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-sm leading-relaxed text-muted">
          Accuracy alone is misleading here, because 87% of reviews are positive. Macro F1 weighs
          the three classes equally. Positive and negative are predicted well; neutral, often a
          mixed three-star review, is the weakest class (F1 0.31).
        </p>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          Recommendations use a separate content-based method: a weighted mix of TF-IDF cosine
          similarity on book descriptions (40%) and on review text (40%), plus genre overlap
          (Jaccard, 20%).
        </p>
        <p className="mt-3 text-sm">
          <a
            href={`${REPOSITORY}/blob/main/docs/sentiment-model.md`}
            className={linkClass}
            target="_blank"
            rel="noreferrer"
          >
            Read the full model report
          </a>
        </p>
      </section>

      <section aria-labelledby="stack-heading">
        <h2 id="stack-heading" className="font-serif text-2xl">
          Tech stack
        </h2>
        <dl className="mt-4 divide-y divide-line rounded-lg border border-line bg-surface">
          {stack.map((s) => (
            <div key={s.layer} className="grid gap-1 px-4 py-3 sm:grid-cols-[9rem_1fr] sm:gap-4">
              <dt className="text-sm font-medium">{s.layer}</dt>
              <dd className="text-sm text-muted">{s.tech}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="author-heading">
        <h2 id="author-heading" className="font-serif text-2xl">
          Author
        </h2>
        <p className="mt-4 leading-relaxed">
          Built by Xiaoya Zou. See more of my work on{' '}
          <a href={GITHUB_PROFILE} className={linkClass} target="_blank" rel="noreferrer">
            GitHub
          </a>
          , or read the{' '}
          <a href={REPOSITORY} className={linkClass} target="_blank" rel="noreferrer">
            source code for BookBerry
          </a>
          .
        </p>
      </section>

      <section aria-labelledby="data-heading">
        <h2 id="data-heading" className="font-serif text-2xl">
          Data and limits
        </h2>
        <p className="mt-4 text-sm leading-relaxed text-muted">
          Review data comes from Amazon Reviews 2023 (Hou et al., McAuley Lab, UC San Diego) and is
          used for a non-commercial portfolio project. Sentiment labels are model predictions and
          can be wrong.
        </p>
      </section>
    </article>
  );
}
