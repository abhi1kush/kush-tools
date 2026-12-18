import { describe, expect, it } from 'vitest';
import { parseHashRoute } from './hashRoute';

describe('hash routing', () => {
  it('reads the hub and tool routes used on GitHub Pages', () => {
    expect(parseHashRoute('')).toEqual({ kind: 'hub' });
    expect(parseHashRoute('#/')).toEqual({ kind: 'hub' });
    expect(parseHashRoute('#/tool/form-image-editor')).toEqual({
      kind: 'tool',
      toolId: 'form-image-editor',
    });
    expect(parseHashRoute('#/tool/form-image-editor/')).toEqual({
      kind: 'tool',
      toolId: 'form-image-editor',
    });
    expect(parseHashRoute('#/tool/form%20image')).toEqual({
      kind: 'tool',
      toolId: 'form image',
    });
  });

  it('treats unknown paths as not found', () => {
    expect(parseHashRoute('#/missing')).toEqual({ kind: 'not-found' });
    expect(parseHashRoute('#/tool/')).toEqual({ kind: 'not-found' });
    expect(parseHashRoute('#/tool/a/b')).toEqual({ kind: 'not-found' });
  });
});
