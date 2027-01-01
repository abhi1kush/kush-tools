import { orientedSize, readJpegOrientation } from './exifOrientation';
import type { PdfPageImage } from './pdfBuilder';

export const MAX_PDF_IMAGE_EDGE = 2048;
export const PDF_JPEG_QUALITY = 0.84;

export type PreparedPdfImage = PdfPageImage & {
  previewUrl: string;
  fileName: string;
};

export function isAcceptedImage(file: File): boolean {
  const fileName = file.name.toLowerCase();
  return (
    file.type === 'image/jpeg' ||
    file.type === 'image/png' ||
    file.type === 'image/webp' ||
    fileName.endsWith('.jpg') ||
    fileName.endsWith('.jpeg') ||
    fileName.endsWith('.png') ||
    fileName.endsWith('.webp')
  );
}

export async function prepareImageForPdf(file: File): Promise<PreparedPdfImage> {
  const sourceBytes = new Uint8Array(await file.arrayBuffer());
  const decoded = await decodeImage(file, sourceBytes);
  try {
    const scale = Math.min(1, MAX_PDF_IMAGE_EDGE / Math.max(decoded.width, decoded.height));
    const outputWidth = Math.max(1, Math.round(decoded.width * scale));
    const outputHeight = Math.max(1, Math.round(decoded.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = outputWidth;
    canvas.height = outputHeight;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('This browser cannot prepare images for a PDF.');
    }
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, outputWidth, outputHeight);
    context.drawImage(decoded.source, 0, 0, outputWidth, outputHeight);
    const jpegBlob = await canvasToJpeg(canvas);
    const jpegBytes = new Uint8Array(await jpegBlob.arrayBuffer());
    return {
      bytes: jpegBytes,
      mimeType: 'image/jpeg',
      width: outputWidth,
      height: outputHeight,
      previewUrl: URL.createObjectURL(jpegBlob),
      fileName: file.name,
    };
  } finally {
    decoded.close();
  }
}

type DecodedImage = {
  source: CanvasImageSource;
  width: number;
  height: number;
  close: () => void;
};

async function decodeImage(file: File, sourceBytes: Uint8Array): Promise<DecodedImage> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        close: () => bitmap.close(),
      };
    } catch {
      // Fall through to an HTML image element and manual EXIF rotation.
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const image = await loadHtmlImage(objectUrl);
    const orientation =
      file.type === 'image/jpeg' || /\.jpe?g$/.test(file.name.toLowerCase())
        ? readJpegOrientation(sourceBytes)
        : 1;
    if (orientation === 1) {
      return {
        source: image,
        width: image.naturalWidth,
        height: image.naturalHeight,
        close: () => URL.revokeObjectURL(objectUrl),
      };
    }

    const rotated = drawOrientedImage(image, orientation);
    URL.revokeObjectURL(objectUrl);
    return {
      source: rotated,
      width: rotated.width,
      height: rotated.height,
      close: () => undefined,
    };
  } catch (error) {
    URL.revokeObjectURL(objectUrl);
    throw error;
  }
}

function loadHtmlImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('That image could not be read.'));
    image.src = url;
  });
}

function drawOrientedImage(image: HTMLImageElement, orientation: number): HTMLCanvasElement {
  const size = orientedSize(image.naturalWidth, image.naturalHeight, orientation);
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('This browser cannot prepare images for a PDF.');
  }

  switch (orientation) {
    case 2:
      context.translate(size.width, 0);
      context.scale(-1, 1);
      break;
    case 3:
      context.translate(size.width, size.height);
      context.rotate(Math.PI);
      break;
    case 4:
      context.translate(0, size.height);
      context.scale(1, -1);
      break;
    case 5:
      context.rotate(0.5 * Math.PI);
      context.scale(1, -1);
      break;
    case 6:
      context.rotate(0.5 * Math.PI);
      context.translate(0, -image.naturalHeight);
      break;
    case 7:
      context.rotate(0.5 * Math.PI);
      context.translate(image.naturalWidth, -image.naturalHeight);
      context.scale(-1, 1);
      break;
    case 8:
      context.rotate(-0.5 * Math.PI);
      context.translate(-image.naturalWidth, 0);
      break;
    default:
      break;
  }

  context.drawImage(image, 0, 0);
  return canvas;
}

function canvasToJpeg(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('The image could not be compressed for the PDF.'));
          return;
        }
        resolve(blob);
      },
      'image/jpeg',
      PDF_JPEG_QUALITY,
    );
  });
}
