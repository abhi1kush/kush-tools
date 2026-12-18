import { Component, lazy, Suspense, useMemo, type ReactNode } from 'react';
import { getCategoryById } from '../tools/categories';
import { getToolById } from '../tools/registry';

type ToolErrorBoundaryState = { message: string | null };

class ToolErrorBoundary extends Component<{ children: ReactNode }, ToolErrorBoundaryState> {
  state: ToolErrorBoundaryState = { message: null };

  static getDerivedStateFromError(error: Error): ToolErrorBoundaryState {
    return { message: error.message };
  }

  render() {
    if (this.state.message) {
      return (
        <p className="notice" role="alert">
          This tool could not be opened. {this.state.message}
        </p>
      );
    }
    return this.props.children;
  }
}

export function ToolPage({ toolId }: { toolId: string }) {
  const tool = getToolById(toolId);
  const LazyTool = useMemo(() => (tool ? lazy(tool.loadComponent) : null), [tool]);

  if (!tool || !LazyTool) {
    return (
      <div className="page">
        <p className="notice" role="alert">
          That tool is not available.
        </p>
        <a className="text-link" href="#/">
          Back to all tools
        </a>
      </div>
    );
  }

  const category = getCategoryById(tool.categoryId);

  return (
    <div className="page tool-page">
      <p className="back-link">
        <a href="#/">All tools</a>
        {category ? <span>{category.name}</span> : null}
      </p>
      <ToolErrorBoundary>
        <Suspense fallback={<p className="notice">Loading tool…</p>}>
          <LazyTool />
        </Suspense>
      </ToolErrorBoundary>
    </div>
  );
}

export function NotFoundPage() {
  return (
    <div className="page">
      <h1>That page is not here</h1>
      <p>The link does not match a tool in this toolbox.</p>
      <a className="text-link" href="#/">
        Back to all tools
      </a>
    </div>
  );
}
