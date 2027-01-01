import { PDFDocument } from '@cantoo/pdf-lib';
import { layoutImageOnPage, type PageOrientation, type PageSizeMode } from './pageLayout';

export type PdfPageImage = {
  bytes: Uint8Array;
  mimeType: 'image/jpeg' | 'image/png';
  width: number;
  height: number;
};

export type PdfBuildOptions = {
  pageSize: PageSizeMode;
  orientation: PageOrientation;
};

export async function buildImagesPdf(
  pages: PdfPageImage[],
  options: PdfBuildOptions,
): Promise<Uint8Array> {
  if (pages.length === 0) {
    throw new Error('Add at least one image before creating a PDF.');
  }

  const pdfDocument = await PDFDocument.create();
  pdfDocument.setTitle('Images to PDF');
  pdfDocument.setCreator('Kush Tools');
  pdfDocument.setProducer('Kush Tools');

  for (const pageImage of pages) {
    const embeddedImage =
      pageImage.mimeType === 'image/png'
        ? await pdfDocument.embedPng(pageImage.bytes)
        : await pdfDocument.embedJpg(pageImage.bytes);
    const layout = layoutImageOnPage(
      pageImage.width,
      pageImage.height,
      options.pageSize,
      options.orientation,
    );
    const page = pdfDocument.addPage([layout.pageWidth, layout.pageHeight]);
    page.drawImage(embeddedImage, {
      x: layout.imageX,
      y: layout.imageY,
      width: layout.imageWidth,
      height: layout.imageHeight,
    });
  }

  return pdfDocument.save();
}

export async function readPdfPageSizes(
  pdfBytes: Uint8Array,
): Promise<{ width: number; height: number }[]> {
  const pdfDocument = await PDFDocument.load(pdfBytes);
  return pdfDocument.getPages().map((page) => ({
    width: page.getWidth(),
    height: page.getHeight(),
  }));
}
