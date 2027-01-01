import { describe, expect, it } from 'vitest';
import {
  A4_HEIGHT_POINTS,
  A4_MARGIN_POINTS,
  A4_WIDTH_POINTS,
  layoutImageOnPage,
  pixelsToPdfPoints,
  resolvePageOrientation,
} from './pageLayout';

describe('page layout', () => {
  it('chooses orientation from the image when auto is selected', () => {
    expect(resolvePageOrientation(1600, 900, 'auto')).toBe('landscape');
    expect(resolvePageOrientation(900, 1600, 'auto')).toBe('portrait');
    expect(resolvePageOrientation(900, 1600, 'landscape')).toBe('landscape');
  });

  it('makes a fit-to-image page follow the photo size', () => {
    const layout = layoutImageOnPage(960, 480, 'fit-image', 'auto');
    expect(layout.pageWidth).toBeCloseTo(pixelsToPdfPoints(960));
    expect(layout.pageHeight).toBeCloseTo(pixelsToPdfPoints(480));
    expect(layout.imageX).toBeCloseTo(0);
    expect(layout.imageY).toBeCloseTo(0);
    expect(layout.imageWidth).toBeCloseTo(layout.pageWidth);
    expect(layout.imageHeight).toBeCloseTo(layout.pageHeight);
  });

  it('fits and centers an image on A4 with a margin', () => {
    const layout = layoutImageOnPage(2000, 1000, 'a4', 'portrait');
    expect(layout.pageWidth).toBeCloseTo(A4_WIDTH_POINTS);
    expect(layout.pageHeight).toBeCloseTo(A4_HEIGHT_POINTS);
    expect(layout.imageWidth).toBeLessThanOrEqual(A4_WIDTH_POINTS - A4_MARGIN_POINTS * 2 + 0.01);
    expect(layout.imageHeight).toBeLessThanOrEqual(A4_HEIGHT_POINTS - A4_MARGIN_POINTS * 2 + 0.01);
    expect(layout.imageX).toBeCloseTo((layout.pageWidth - layout.imageWidth) / 2);
    expect(layout.imageY).toBeCloseTo((layout.pageHeight - layout.imageHeight) / 2);
    expect(layout.imageWidth / layout.imageHeight).toBeCloseTo(2);
  });

  it('uses a landscape A4 page when asked', () => {
    const layout = layoutImageOnPage(800, 1200, 'a4', 'landscape');
    expect(layout.pageWidth).toBeCloseTo(A4_HEIGHT_POINTS);
    expect(layout.pageHeight).toBeCloseTo(A4_WIDTH_POINTS);
  });
});
