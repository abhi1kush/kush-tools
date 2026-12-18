import { getCategoryById } from '../tools/categories';
import { categoriesInUse, filterTools, getFeaturedTool, getToolsByCategory } from '../tools/registry';
import { CategoryShelf } from './CategoryShelf';
import { FeaturedHero } from './FeaturedHero';

export function HubPage({ query, categoryId }: { query: string; categoryId: string | null }) {
  const visibleTools = filterTools(query, categoryId);
  const browsingEverything = query.trim() === '' && categoryId === null;
  const featuredTool = getFeaturedTool();
  const selectedCategory = categoryId ? getCategoryById(categoryId) : undefined;
  const trimmedQuery = query.trim();

  let resultsDescription = selectedCategory?.description;
  if (trimmedQuery && selectedCategory) {
    resultsDescription = `${selectedCategory.name} tools that match “${trimmedQuery}”.`;
  } else if (trimmedQuery) {
    resultsDescription = `Tools that match “${trimmedQuery}”.`;
  }

  return (
    <div className="hub-page">
      {browsingEverything && featuredTool ? <FeaturedHero tool={featuredTool} /> : null}
      <div className="hub-body frame">
        {visibleTools.length === 0 ? (
          <p className="empty-results" data-testid="empty-results">
            No tools match that search.
          </p>
        ) : browsingEverything ? (
          categoriesInUse().map((category) => (
            <CategoryShelf
              key={category.id}
              title={category.name}
              description={category.description}
              tools={getToolsByCategory(category.id)}
            />
          ))
        ) : (
          <CategoryShelf
            title={selectedCategory?.name ?? 'Matching tools'}
            description={resultsDescription}
            tools={visibleTools}
          />
        )}
      </div>
    </div>
  );
}
