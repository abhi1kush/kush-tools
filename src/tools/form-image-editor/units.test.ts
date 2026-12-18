import { describe, expect, it } from 'vitest';
import { formPresets } from './presets';
import {
  centimetersToPixels,
  formatFileSize,
  formatUnitValue,
  millimetersToPixels,
  resizeLinkedPixels,
  unitToPixels,
} from './units';

describe('length and DPI conversion', () => {
  it('matches the form preset physical sizes at 200 DPI', () => {
    expect(centimetersToPixels(3.5, 200)).toBe(276);
    expect(centimetersToPixels(4.5, 200)).toBe(354);
    expect(centimetersToPixels(1.5, 200)).toBe(118);
    expect(millimetersToPixels(35, 200)).toBe(276);
    expect(millimetersToPixels(15, 200)).toBe(118);

    const passportHd = formPresets.find((preset) => preset.id === 'passport-photo-hd');
    const signatureWide = formPresets.find((preset) => preset.id === 'signature-wide');
    expect(passportHd).toMatchObject({ widthPx: 276, heightPx: 354 });
    expect(signatureWide).toMatchObject({ widthPx: 276, heightPx: 118 });
  });

  it('converts between px, cm, and mm without dropping below 1 pixel', () => {
    expect(unitToPixels(200, 'px', 200)).toBe(200);
    expect(unitToPixels(3.5, 'cm', 200)).toBe(276);
    expect(unitToPixels(15, 'mm', 200)).toBe(118);
    expect(formatUnitValue(276, 'cm', 200)).toBe('3.51');
    expect(formatUnitValue(276, 'px', 200)).toBe('276');
    expect(unitToPixels(0, 'px', 200)).toBe(1);
  });

  it('keeps the output aspect ratio locked while resizing', () => {
    expect(resizeLinkedPixels(200, 230, 'width', 100, true)).toEqual({ width: 100, height: 115 });
    expect(resizeLinkedPixels(200, 230, 'height', 115, true)).toEqual({ width: 100, height: 115 });
    expect(resizeLinkedPixels(200, 230, 'width', 180, false)).toEqual({ width: 180, height: 230 });
  });

  it('shows the exact file size in kilobytes and bytes', () => {
    expect(formatFileSize(51200)).toBe('50.0 KB (51,200 bytes)');
    expect(formatFileSize(1536)).toBe('1.5 KB (1,536 bytes)');
  });
});
