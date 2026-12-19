import { useState } from 'react';
import { getCategoryById } from '../tools/categories';
import { formPresets } from '../tools/form-image-editor/presets';
import type { ToolDefinition } from '../tools/types';
import { LaunchIcon } from './LaunchIcon';
import { ToolArtwork } from './ToolArtwork';

export function FeaturedHero({ tool }: { tool: ToolDefinition }) {
  const [presetsOpen, setPresetsOpen] = useState(false);
  const category = getCategoryById(tool.categoryId);
  const quickPresets =
    tool.id === 'form-image-editor' ? formPresets.filter((preset) => preset.id !== 'custom') : [];
  const highlights = tool.highlights ?? [];

  return (
    <section className="featured-hero" aria-label="Featured tool">
      <div className="featured-hero-inner frame">
        <div className="featured-hero-copy">
          {category ? <p className="hero-kicker">{category.name}</p> : null}
          <h2>{tool.name}</h2>
          <p className="hero-tagline">{tool.tagline ?? tool.description}</p>
          {highlights.length > 0 ? (
            <ul className="hero-highlights">
              {highlights.map((highlight) => (
                <li key={highlight}>{highlight}</li>
              ))}
            </ul>
          ) : null}
          <div className="hero-actions">
            <a className="launch-button" href={`#/tool/${tool.id}`}>
              <LaunchIcon />
              Launch
            </a>
            <button
              type="button"
              className="quiet-button"
              aria-expanded={presetsOpen}
              aria-controls="quick-presets"
              onClick={() => setPresetsOpen((open) => !open)}
            >
              Quick Presets
            </button>
          </div>
          {presetsOpen ? (
            <div className="quick-presets" id="quick-presets">
              <p>{tool.description}</p>
              {quickPresets.length > 0 ? (
                <ul>
                  {quickPresets.map((preset) => (
                    <li key={preset.id}>
                      <strong>{preset.name}</strong>
                      <span>{preset.detail}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
        </div>
        <div className="featured-hero-art">
          <ToolArtwork name={tool.thumbnail} />
        </div>
      </div>
    </section>
  );
}
