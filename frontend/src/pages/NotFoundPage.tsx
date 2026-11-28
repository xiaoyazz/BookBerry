import { Link } from 'react-router';

export function NotFoundPage() {
  return (
    <div className="py-20 text-center">
      <h1 className="font-serif text-3xl">Page not found</h1>
      <p className="mt-2 text-muted">This page or book does not exist.</p>
      <Link to="/" className="mt-6 inline-block text-accent underline underline-offset-4">
        Back to all books
      </Link>
    </div>
  );
}
