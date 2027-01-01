import { describe, expect, it } from 'vitest';
import { moveItem, moveItemByOffset, removeItemAt } from './pageOrder';

describe('page order', () => {
  const pages = ['cover', 'receipt', 'id-card', 'signature'];

  it('moves an image to a new position', () => {
    expect(moveItem(pages, 0, 2)).toEqual(['receipt', 'id-card', 'cover', 'signature']);
    expect(moveItem(pages, 3, 0)).toEqual(['signature', 'cover', 'receipt', 'id-card']);
  });

  it('moves an image earlier or later by one place', () => {
    expect(moveItemByOffset(pages, 2, -1)).toEqual(['cover', 'id-card', 'receipt', 'signature']);
    expect(moveItemByOffset(pages, 1, 1)).toEqual(['cover', 'id-card', 'receipt', 'signature']);
  });

  it('leaves the list unchanged for invalid moves', () => {
    expect(moveItem(pages, 1, 1)).toBe(pages);
    expect(moveItem(pages, -1, 0)).toBe(pages);
    expect(moveItem(pages, 0, 9)).toBe(pages);
    expect(moveItemByOffset(pages, 0, -1)).toBe(pages);
  });

  it('removes an image and keeps the remaining order', () => {
    expect(removeItemAt(pages, 1)).toEqual(['cover', 'id-card', 'signature']);
    expect(removeItemAt(pages, 8)).toBe(pages);
  });
});
