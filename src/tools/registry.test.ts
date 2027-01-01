import { describe, expect, it } from 'vitest';
import { getCategoryById } from './categories';
import {
  categoriesInUse,
  filterTools,
  getFeaturedTool,
  getToolById,
  getToolsByCategory,
} from './registry';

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
    expect(getToolsByCategory('documents-pdf').map((tool) => tool.id)).toEqual(['images-to-pdf']);
    expect(getToolsByCategory('image-photo')).toHaveLength(1);
    expect(categoriesInUse().map((category) => category.id)).toEqual(['image-photo', 'documents-pdf']);
  });

  it('finds the images to PDF tool in the documents category', () => {
    const tool = getToolById('images-to-pdf');
    expect(tool?.name).toBe('Images to PDF');
    expect(tool?.categoryId).toBe('documents-pdf');
    expect(tool?.thumbnail).toBe('pdf-pages');
    expect(tool?.icon).toBe('pdf');
  });

  it('filters tools by name, description, and keywords', () => {
    expect(filterTools('passport', null).map((tool) => tool.id)).toEqual(['form-image-editor']);
    expect(filterTools('PAN', 'image-photo')).toHaveLength(1);
    expect(filterTools('signature', null).map((tool) => tool.id)).toEqual(['form-image-editor']);
    expect(filterTools('webassembly', null)).toHaveLength(1);
    expect(filterTools('pdf', null).map((tool) => tool.id)).toEqual(['images-to-pdf']);
    expect(filterTools('no-such-tool', null)).toEqual([]);
    expect(filterTools('passport', 'file-conversion')).toEqual([]);
    expect(filterTools('  ', null)).toHaveLength(2);
  });

  it('features the form image editor for the hub hero', () => {
    const featured = getFeaturedTool();
    expect(featured?.id).toBe('form-image-editor');
    expect(featured?.tagline).toMatch(/passport/i);
    expect(featured?.highlights).toEqual(
      expect.arrayContaining([
        'Passport & PAN Presets',
        'Target KB Compression',
        'Rust WebAssembly',
        '100% On-Device',
      ]),
    );
    expect(featured?.thumbnail).toBe('form-studio');
    expect(featured?.accentColor).toBe('#2f6f68');
  });
});
