import type { ComponentType } from 'react';

export type ToolCategory = {
  id: string;
  name: string;
  description: string;
};

export type ToolIconName = 'image' | 'pdf';

export type ToolThumbnail = 'form-studio' | 'pdf-pages';

export type ToolDefinition = {
  id: string;
  name: string;
  description: string;
  categoryId: string;
  icon: ToolIconName;
  keywords: string[];
  loadComponent: () => Promise<{ default: ComponentType }>;
  /** Shown in the wide hero on the hub home shelf. */
  featured?: boolean;
  /** One-line pitch used in the hero and on the poster. */
  tagline?: string;
  /** Short capability chips on the featured hero. */
  highlights?: string[];
  /** Soft accent used to tint this tool's poster. */
  accentColor?: string;
  /** Built-in artwork drawn on the hero and the poster. */
  thumbnail?: ToolThumbnail;
};
