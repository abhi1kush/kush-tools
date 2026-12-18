import { categoriesInUse } from '../tools/registry';
import type { ThemePreference } from '../theme/themeSchedule';

const themeChoices: { id: ThemePreference; label: string; hint: string }[] = [
  {
    id: 'auto',
    label: 'Auto',
    hint: 'Light from 6:00 AM to 6:00 PM, night from 6:00 PM to 6:00 AM',
  },
  { id: 'light', label: 'Light', hint: 'Always use the light theme' },
  { id: 'night', label: 'Night', hint: 'Always use the night theme' },
];

export function SiteHeader({
  query,
  categoryId,
  onQueryChange,
  onCategoryChange,
  showBrowse,
  brandIsPageTitle,
  themePreference,
  onThemePreference,
}: {
  query: string;
  categoryId: string | null;
  onQueryChange: (query: string) => void;
  onCategoryChange: (categoryId: string | null) => void;
  showBrowse: boolean;
  brandIsPageTitle: boolean;
  themePreference: ThemePreference;
  onThemePreference: (preference: ThemePreference) => void;
}) {
  const categories = categoriesInUse();
  const brandTitle = brandIsPageTitle ? (
    <h1>Kush Tools</h1>
  ) : (
    <p className="brand-title">Kush Tools</p>
  );

  return (
    <header className="site-header">
      <div className="site-header-inner frame">
        <a className="brand" href="#/">
          <span className="brand-mark" aria-hidden="true">
            Kt
          </span>
          {brandTitle}
        </a>

        {showBrowse ? (
          <nav className="category-nav" aria-label="Tool categories">
            <button
              type="button"
              aria-pressed={categoryId === null}
              onClick={() => onCategoryChange(null)}
            >
              All
            </button>
            {categories.map((category) => (
              <button
                key={category.id}
                type="button"
                data-testid="category-pill"
                aria-pressed={categoryId === category.id}
                onClick={() => onCategoryChange(category.id)}
              >
                {category.name}
              </button>
            ))}
          </nav>
        ) : (
          <span className="header-spacer" />
        )}

        {showBrowse ? (
          <label className="search-field">
            <span className="visually-hidden">Search tools</span>
            <SearchIcon />
            <input
              data-testid="tool-search"
              type="search"
              value={query}
              placeholder="Search tools"
              onChange={(event) => onQueryChange(event.target.value)}
            />
          </label>
        ) : null}

        <div className="theme-switcher" role="group" aria-label="Color theme">
          {themeChoices.map((choice) => (
            <button
              key={choice.id}
              type="button"
              title={choice.hint}
              aria-pressed={themePreference === choice.id}
              onClick={() => onThemePreference(choice.id)}
            >
              {choice.label}
            </button>
          ))}
        </div>
      </div>
    </header>
  );
}

function SearchIcon() {
  return (
    <svg className="search-icon" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="11" cy="11" r="6.25" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="M15.8 15.8 19 19" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
