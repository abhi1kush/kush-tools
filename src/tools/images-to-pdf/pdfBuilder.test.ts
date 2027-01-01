import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';
import { A4_HEIGHT_POINTS, A4_WIDTH_POINTS, pixelsToPdfPoints } from './pageLayout';
import { buildImagesPdf, readPdfPageSizes, type PdfPageImage } from './pdfBuilder';

function pngPage(width: number, height: number, red: number, green: number, blue: number): PdfPageImage {
  const png = new PNG({ width, height });
  for (let index = 0; index < png.data.length; index += 4) {
    png.data[index] = red;
    png.data[index + 1] = green;
    png.data[index + 2] = blue;
    png.data[index + 3] = 255;
  }
  return {
    bytes: PNG.sync.write(png),
    mimeType: 'image/png',
    width,
    height,
  };
}

describe('PDF generation', () => {
  it('writes one page per image in the given order', async () => {
    const pages = [
      pngPage(120, 80, 200, 40, 40),
      pngPage(90, 140, 40, 160, 70),
      pngPage(70, 70, 40, 80, 190),
    ];
    const pdfBytes = await buildImagesPdf(pages, { pageSize: 'fit-image', orientation: 'auto' });
    const pageSizes = await readPdfPageSizes(pdfBytes);

    expect(pdfBytes[0]).toBe(0x25);
    expect(String.fromCharCode(pdfBytes[1] ?? 0, pdfBytes[2] ?? 0, pdfBytes[3] ?? 0)).toBe('PDF');
    expect(pageSizes).toHaveLength(3);
    expect(pageSizes[0]?.width).toBeCloseTo(pixelsToPdfPoints(120));
    expect(pageSizes[0]?.height).toBeCloseTo(pixelsToPdfPoints(80));
    expect(pageSizes[1]?.width).toBeCloseTo(pixelsToPdfPoints(90));
    expect(pageSizes[1]?.height).toBeCloseTo(pixelsToPdfPoints(140));
    expect(pageSizes[2]?.width).toBeCloseTo(pixelsToPdfPoints(70));
    expect(pageSizes[2]?.height).toBeCloseTo(pixelsToPdfPoints(70));
  });

  it('keeps the reordered page sequence', async () => {
    const first = pngPage(110, 60, 180, 50, 50);
    const second = pngPage(50, 130, 50, 150, 80);
    const pdfBytes = await buildImagesPdf([second, first], {
      pageSize: 'fit-image',
      orientation: 'auto',
    });
    const pageSizes = await readPdfPageSizes(pdfBytes);

    expect(pageSizes).toHaveLength(2);
    expect(pageSizes[0]?.width).toBeCloseTo(pixelsToPdfPoints(50));
    expect(pageSizes[0]?.height).toBeCloseTo(pixelsToPdfPoints(130));
    expect(pageSizes[1]?.width).toBeCloseTo(pixelsToPdfPoints(110));
    expect(pageSizes[1]?.height).toBeCloseTo(pixelsToPdfPoints(60));
  });

  it('places every image on an A4 page', async () => {
    const pdfBytes = await buildImagesPdf(
      [pngPage(160, 90, 20, 20, 20), pngPage(90, 160, 240, 240, 240)],
      { pageSize: 'a4', orientation: 'auto' },
    );
    const pageSizes = await readPdfPageSizes(pdfBytes);

    expect(pageSizes).toHaveLength(2);
    expect(pageSizes[0]?.width).toBeCloseTo(A4_HEIGHT_POINTS);
    expect(pageSizes[0]?.height).toBeCloseTo(A4_WIDTH_POINTS);
    expect(pageSizes[1]?.width).toBeCloseTo(A4_WIDTH_POINTS);
    expect(pageSizes[1]?.height).toBeCloseTo(A4_HEIGHT_POINTS);
  });

  it('refuses to build a PDF with no images', async () => {
    await expect(buildImagesPdf([], { pageSize: 'fit-image', orientation: 'auto' })).rejects.toThrow(
      /at least one image/i,
    );
  });
});
