import { HubPage } from './components/HubPage';
import { NotFoundPage, ToolPage } from './components/ToolPage';
import { SiteHeader } from './components/SiteHeader';
import { useHashRoute } from './routing/useHashRoute';

export function App() {
  const route = useHashRoute();

  return (
    <div className="app-shell">
      <SiteHeader />
      <main>
        {route.kind === 'hub' ? <HubPage /> : null}
        {route.kind === 'tool' ? <ToolPage toolId={route.toolId} /> : null}
        {route.kind === 'not-found' ? <NotFoundPage /> : null}
      </main>
    </div>
  );
}
