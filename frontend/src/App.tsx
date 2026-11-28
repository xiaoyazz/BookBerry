import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router';
import { Layout } from './components/Layout';
import { LoadingState } from './components/States';
import { BooksPage } from './pages/BooksPage';
import { NotFoundPage } from './pages/NotFoundPage';

// Pages with charts load on demand, so the explorer does not download the chart library.
const BookPage = lazy(() => import('./pages/BookPage').then((m) => ({ default: m.BookPage })));
const DashboardPage = lazy(() =>
  import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })),
);

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<BooksPage />} />
        <Route
          path="books/:id"
          element={
            <Suspense fallback={<LoadingState />}>
              <BookPage />
            </Suspense>
          }
        />
        <Route
          path="dashboard"
          element={
            <Suspense fallback={<LoadingState />}>
              <DashboardPage />
            </Suspense>
          }
        />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
