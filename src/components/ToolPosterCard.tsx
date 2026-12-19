import type { CSSProperties } from 'react';
import { getCategoryById } from '../tools/categories';
import type { ToolDefinition } from '../tools/types';
import { LaunchIcon } from './LaunchIcon';
import { ToolArtwork } from './ToolArtwork';
import { ToolIcon } from './ToolIcon';

export function ToolPosterCard({ tool }: { tool: ToolDefinition }) {
  const category = getCategoryById(tool.categoryId);
  const accentStyle = tool.accentColor
    ? ({ '--poster-accent': tool.accentColor } as CSSProperties)
    : undefined;

  return (
    <a
      className="poster-card"
      data-testid="tool-card"
      href={`#/tool/${tool.id}`}
      style={accentStyle}
    >
      <div className="poster-art">
        <ToolArtwork name={tool.thumbnail} />
        <span className="poster-icon">
          <ToolIcon name={tool.icon} />
        </span>
      </div>
      <div className="poster-copy">
        {category ? <p className="poster-kicker">{category.name}</p> : null}
        <h3>{tool.name}</h3>
        <p>{tool.tagline ?? tool.description}</p>
        <span className="launch-pill">
          <LaunchIcon />
          Launch
        </span>
      </div>
    </a>
  );
}
