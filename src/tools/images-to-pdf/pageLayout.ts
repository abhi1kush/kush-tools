export type PageSizeMode = 'fit-image' | 'a4';
export type PageOrientation = 'auto' | 'portrait' | 'landscape';

export type PageLayout = {
  pageWidth: number;
  pageHeight: number;
  imageX: number;
  imageY: number;
  imageWidth: number;
  imageHeight: number;
};

export const A4_WIDTH_POINTS = 595.28;
export const A4_HEIGHT_POINTS = 841.89;
export const A4_MARGIN_POINTS = 28;
export const PDF_POINTS_PER_INCH = 72;
export const IMAGE_PIXELS_PER_INCH = 96;

export function pixelsToPdfPoints(pixels: number): number {
  return (pixels * PDF_POINTS_PER_INCH) / IMAGE_PIXELS_PER_INCH;
}

export function resolvePageOrientation(
  imageWidth: number,
  imageHeight: number,
  orientation: PageOrientation,
): 'portrait' | 'landscape' {
  if (orientation === 'portrait' || orientation === 'landscape') {
    return orientation;
  }
  return imageWidth > imageHeight ? 'landscape' : 'portrait';
}

export function layoutImageOnPage(
  imageWidthPixels: number,
  imageHeightPixels: number,
  pageSize: PageSizeMode,
  orientation: PageOrientation,
): PageLayout {
  const imageWidth = Math.max(1, imageWidthPixels);
  const imageHeight = Math.max(1, imageHeightPixels);
  const resolvedOrientation = resolvePageOrientation(imageWidth, imageHeight, orientation);

  if (pageSize === 'fit-image') {
    let pageWidth = pixelsToPdfPoints(imageWidth);
    let pageHeight = pixelsToPdfPoints(imageHeight);
    const pageIsLandscape = pageWidth > pageHeight;
    if (resolvedOrientation === 'landscape' && !pageIsLandscape) {
      [pageWidth, pageHeight] = [pageHeight, pageWidth];
    }
    if (resolvedOrientation === 'portrait' && pageIsLandscape) {
      [pageWidth, pageHeight] = [pageHeight, pageWidth];
    }
    const fitted = fitInside(imageWidth, imageHeight, pageWidth, pageHeight);
    return {
      pageWidth,
      pageHeight,
      imageX: (pageWidth - fitted.width) / 2,
      imageY: (pageHeight - fitted.height) / 2,
      imageWidth: fitted.width,
      imageHeight: fitted.height,
    };
  }

  const pageWidth = resolvedOrientation === 'landscape' ? A4_HEIGHT_POINTS : A4_WIDTH_POINTS;
  const pageHeight = resolvedOrientation === 'landscape' ? A4_WIDTH_POINTS : A4_HEIGHT_POINTS;
  const availableWidth = pageWidth - A4_MARGIN_POINTS * 2;
  const availableHeight = pageHeight - A4_MARGIN_POINTS * 2;
  const fitted = fitInside(imageWidth, imageHeight, availableWidth, availableHeight);

  return {
    pageWidth,
    pageHeight,
    imageX: (pageWidth - fitted.width) / 2,
    imageY: (pageHeight - fitted.height) / 2,
    imageWidth: fitted.width,
    imageHeight: fitted.height,
  };
}

function fitInside(
  imageWidth: number,
  imageHeight: number,
  boxWidth: number,
  boxHeight: number,
): { width: number; height: number } {
  const scale = Math.min(boxWidth / imageWidth, boxHeight / imageHeight);
  return {
    width: imageWidth * scale,
    height: imageHeight * scale,
  };
}
