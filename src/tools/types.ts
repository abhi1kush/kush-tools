import type { ComponentType } from 'react';

export type ToolCategory = {
  id: string;
  name: string;
  description: string;
};

export type ToolIconName = 'image';

export type ToolDefinition = {
  id: string;
  name: string;
  description: string;
  categoryId: string;
  icon: ToolIconName;
  keywords: string[];
  loadComponent: () => Promise<{ default: ComponentType }>;
};
