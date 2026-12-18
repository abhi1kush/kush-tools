import { useMemo, useState } from 'react';
import { categoriesInUse, filterTools } from '../tools/registry';
import { getCategoryById } from '../tools/categories';
import { ToolIcon } from './ToolIcon';

export function HubPage() {
  const [query, setQuery] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const visibleCategories = useMemo(() => categoriesInUse(), []);
  const visibleTools = filterTools(query, categoryId);

  return (
    <div className="page hub-page">
      <section className="hub-intro">
        <h1>Kush Tools</h1>
        <p>
          A small toolbox for form photos and everyday file tasks. Every tool runs in your browser,
          and your files stay on this device.
        </p>
      </section>

      <div className="hub-controls">
        <label className="search-field">
          <span>Search tools</span>
          <input
            data-testid="tool-search"
            type="search"
            value={query}
            placeholder="Search by name or keyword"
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <div className="category-pills" role="group" aria-label="Tool categories">
          <button
            type="button"
            aria-pressed={categoryId === null}
            onClick={() => setCategoryId(null)}
          >
            All
          </button>
          {visibleCategories.map((category) => (
            <button
              key={category.id}
              type="button"
              data-testid="category-pill"
              aria-pressed={categoryId === category.id}
              onClick={() => setCategoryId(category.id)}
            >
              {category.name}
            </button>
          ))}
        </div>
      </div>

      {visibleTools.length === 0 ? (
        <p className="empty-results" data-testid="empty-results">
          No tools match that search.
        </p>
      ) : (
        <ul className="tool-grid">
          {visibleTools.map((tool) => {
            const category = getCategoryById(tool.categoryId);
            return (
              <li key={tool.id}>
                <a className="tool-card" data-testid="tool-card" href={`#/tool/${tool.id}`}>
                  <span className="tool-card-icon">
                    <ToolIcon name={tool.icon} />
                  </span>
                  <h2>{tool.name}</h2>
                  <p>{tool.description}</p>
                  {category ? <span className="tool-card-category">{category.name}</span> : null}
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
