import { Route, Routes } from 'react-router';
import { Layout } from './components/Layout';
import { BookPage } from './pages/BookPage';
import { BooksPage } from './pages/BooksPage';
import { NotFoundPage } from './pages/NotFoundPage';

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<BooksPage />} />
        <Route path="books/:id" element={<BookPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
