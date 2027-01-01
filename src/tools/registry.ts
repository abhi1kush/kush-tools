import { getCategoryById, toolCategories } from './categories';
import type { ToolCategory, ToolDefinition } from './types';

export const tools: ToolDefinition[] = [
  {
    id: 'form-image-editor',
    name: 'Form Image Editor',
    description:
      'Crop, resize, and compress photos and signatures for passport, PAN, and other application forms. Processing stays on your device.',
    categoryId: 'image-photo',
    icon: 'image',
    keywords: [
      'passport',
      'photo',
      'signature',
      'pan',
      'crop',
      'compress',
      'jpeg',
      'png',
      'webp',
      'dpi',
      'form',
    ],
    featured: true,
    tagline: 'Crop, resize, and compress passport, signature, and PAN photos on your device.',
    highlights: [
      'Passport & PAN Presets',
      'Target KB Compression',
      'Rust WebAssembly',
      '100% On-Device',
    ],
    accentColor: '#2f6f68',
    thumbnail: 'form-studio',
    loadComponent: () => import('./form-image-editor/FormImageEditor'),
  },
  {
    id: 'images-to-pdf',
    name: 'Images to PDF',
    description:
      'Upload photos, arrange the page order, and download one PDF. Processing stays on your device.',
    categoryId: 'documents-pdf',
    icon: 'pdf',
    keywords: [
      'pdf',
      'images',
      'photos',
      'jpeg',
      'png',
      'webp',
      'merge',
      'combine',
      'convert',
      'document',
    ],
    tagline: 'Turn several photos into one PDF, with the page order you choose.',
    highlights: ['Multiple Images', 'Drag to Reorder', 'A4 or Fit Page', '100% On-Device'],
    accentColor: '#3d6d86',
    thumbnail: 'pdf-pages',
    loadComponent: () => import('./images-to-pdf/ImagesToPdf'),
  },
];

export function getToolById(toolId: string): ToolDefinition | undefined {
  return tools.find((tool) => tool.id === toolId);
}

export function getFeaturedTool(): ToolDefinition | undefined {
  return tools.find((tool) => tool.featured) ?? tools[0];
}

export function getToolsByCategory(categoryId: string): ToolDefinition[] {
  return tools.filter((tool) => tool.categoryId === categoryId);
}

export function categoriesInUse(): ToolCategory[] {
  const usedCategoryIds = new Set(tools.map((tool) => tool.categoryId));
  return toolCategories.filter((category) => usedCategoryIds.has(category.id));
}

export function filterTools(query: string, categoryId: string | null): ToolDefinition[] {
  const normalizedQuery = query.trim().toLowerCase();
  return tools.filter((tool) => {
    if (categoryId && tool.categoryId !== categoryId) {
      return false;
    }
    if (!normalizedQuery) {
      return true;
    }
    const categoryName = getCategoryById(tool.categoryId)?.name ?? '';
    const searchableText = [
      tool.name,
      tool.description,
      tool.tagline ?? '',
      categoryName,
      ...(tool.highlights ?? []),
      ...tool.keywords,
    ]
      .join(' ')
      .toLowerCase();
    return searchableText.includes(normalizedQuery);
  });
}
