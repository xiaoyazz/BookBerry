import { Link, NavLink, Outlet } from 'react-router';
import { ThemeToggle } from './ThemeToggle';

export function Layout() {
  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:rounded focus:bg-surface focus:px-3 focus:py-2"
      >
        Skip to content
      </a>

      <header className="border-b border-line">
        <div className="mx-auto flex max-w-6xl items-center gap-8 px-4 py-4 sm:px-6">
          <Link to="/" className="font-serif text-xl font-semibold text-accent">
            BookBerry
          </Link>
          <nav aria-label="Main" className="flex gap-6 text-sm">
            <NavLink
              to="/"
              end
              className={({ isActive }) => (isActive ? 'text-ink' : 'text-muted hover:text-ink')}
            >
              Explore
            </NavLink>
          </nav>
          <div className="ml-auto">
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        <Outlet />
      </main>

      <footer className="border-t border-line">
        <p className="mx-auto max-w-6xl px-4 py-6 text-xs text-muted sm:px-6">
          Books marked “Synthetic” use invented demo data, not real reader reviews.
        </p>
      </footer>
    </div>
  );
}
