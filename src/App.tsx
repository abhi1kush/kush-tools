import { useState } from 'react';
import { HubPage } from './components/HubPage';
import { NotFoundPage, ToolPage } from './components/ToolPage';
import { SiteHeader } from './components/SiteHeader';
import { useHashRoute } from './routing/useHashRoute';
import { useThemePreference } from './theme/useThemePreference';

export function App() {
  const route = useHashRoute();
  const { preference, setPreference } = useThemePreference();
  const [query, setQuery] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const onHub = route.kind === 'hub';

  return (
    <div className="app-shell">
      <SiteHeader
        query={query}
        categoryId={categoryId}
        onQueryChange={setQuery}
        onCategoryChange={setCategoryId}
        showBrowse={onHub}
        brandIsPageTitle={onHub}
        themePreference={preference}
        onThemePreference={setPreference}
      />
      <main>
        {route.kind === 'hub' ? <HubPage query={query} categoryId={categoryId} /> : null}
        {route.kind === 'tool' ? <ToolPage toolId={route.toolId} /> : null}
        {route.kind === 'not-found' ? <NotFoundPage /> : null}
      </main>
    </div>
  );
}
