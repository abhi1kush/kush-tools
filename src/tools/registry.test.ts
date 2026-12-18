import { describe, expect, it } from 'vitest';
import { getCategoryById } from './categories';
import { categoriesInUse, filterTools, getToolById, getToolsByCategory } from './registry';

describe('tool registry', () => {
  it('finds the form image editor and its category', () => {
    const tool = getToolById('form-image-editor');
    expect(tool?.name).toBe('Form Image Editor');
    expect(tool?.categoryId).toBe('image-photo');
    expect(getCategoryById('image-photo')?.name).toBe('Image & Photo');
  });

  it('keeps future categories defined and hides them until a tool uses them', () => {
    expect(getCategoryById('file-conversion')?.name).toBe('File Conversion');
    expect(getCategoryById('documents-pdf')?.name).toBe('Documents & PDF');
    expect(getToolsByCategory('file-conversion')).toEqual([]);
    expect(getToolsByCategory('documents-pdf')).toEqual([]);
    expect(getToolsByCategory('image-photo')).toHaveLength(1);
    expect(categoriesInUse().map((category) => category.id)).toEqual(['image-photo']);
  });

  it('filters tools by name, description, and keywords', () => {
    expect(filterTools('passport', null).map((tool) => tool.id)).toEqual(['form-image-editor']);
    expect(filterTools('PAN', 'image-photo')).toHaveLength(1);
    expect(filterTools('signature', null)).toHaveLength(1);
    expect(filterTools('no-such-tool', null)).toEqual([]);
    expect(filterTools('passport', 'file-conversion')).toEqual([]);
    expect(filterTools('  ', null)).toHaveLength(1);
  });
});
