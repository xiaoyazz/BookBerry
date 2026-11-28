import { Link, NavLink, Outlet } from 'react-router';
import { ThemeToggle } from './ThemeToggle';

const navItems = [
  { to: '/', label: 'Explore' },
  { to: '/dashboard', label: 'Dashboard' },
];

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
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end
                className={({ isActive }) => (isActive ? 'text-ink' : 'text-muted hover:text-ink')}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-1">
            <a
              href="https://github.com/xiaoyazz"
              target="_blank"
              rel="noreferrer"
              aria-label="GitHub profile (opens in a new tab)"
              title="GitHub"
              className="rounded-md p-2 text-muted hover:bg-accent-soft hover:text-ink"
            >
              {/* GitHub mark */}
              <svg viewBox="0 0 16 16" className="size-5" fill="currentColor" aria-hidden="true">
                <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8z" />
              </svg>
            </a>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        <Outlet />
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto max-w-6xl space-y-1 px-4 py-6 text-xs text-muted sm:px-6">
          <p>
            Review data: Amazon Reviews 2023 (Hou et al., McAuley Lab, UC San Diego), used for a
            non-commercial portfolio project. Books marked “Synthetic” use invented demo data.
          </p>
          <p>Sentiment labels are model predictions and can be wrong.</p>
        </div>
      </footer>
    </div>
  );
}
