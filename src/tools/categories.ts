import type { ToolCategory } from './types';

export const toolCategories: ToolCategory[] = [
  {
    id: 'image-photo',
    name: 'Image & Photo',
    description: 'Resize, crop, and compress photos and scans.',
  },
  {
    id: 'file-conversion',
    name: 'File Conversion',
    description: 'Convert files between common formats.',
  },
  {
    id: 'documents-pdf',
    name: 'Documents & PDF',
    description: 'Work with PDFs and document files.',
  },
];

export function getCategoryById(categoryId: string): ToolCategory | undefined {
  return toolCategories.find((category) => category.id === categoryId);
}
