const CENTIMETRES_PER_INCH = 2.54;

export type LengthUnit = 'px' | 'cm' | 'mm';

export function centimetersToPixels(centimeters: number, dotsPerInch: number): number {
  if (dotsPerInch <= 0 || !Number.isFinite(centimeters)) {
    return 1;
  }
  return Math.max(1, Math.round((centimeters / CENTIMETRES_PER_INCH) * dotsPerInch));
}

export function millimetersToPixels(millimeters: number, dotsPerInch: number): number {
  return centimetersToPixels(millimeters / 10, dotsPerInch);
}

export function pixelsToCentimeters(pixels: number, dotsPerInch: number): number {
  if (dotsPerInch <= 0) {
    return 0;
  }
  return (pixels / dotsPerInch) * CENTIMETRES_PER_INCH;
}

export function pixelsToMillimeters(pixels: number, dotsPerInch: number): number {
  return pixelsToCentimeters(pixels, dotsPerInch) * 10;
}

export function unitToPixels(value: number, unit: LengthUnit, dotsPerInch: number): number {
  if (!Number.isFinite(value) || value <= 0) {
    return 1;
  }
  if (unit === 'px') {
    return Math.max(1, Math.round(value));
  }
  if (unit === 'cm') {
    return centimetersToPixels(value, dotsPerInch);
  }
  return millimetersToPixels(value, dotsPerInch);
}

export function formatUnitValue(pixels: number, unit: LengthUnit, dotsPerInch: number): string {
  if (unit === 'px') {
    return String(Math.max(1, Math.round(pixels)));
  }
  const measured =
    unit === 'cm'
      ? pixelsToCentimeters(pixels, dotsPerInch)
      : pixelsToMillimeters(pixels, dotsPerInch);
  const rounded = Math.round(measured * 100) / 100;
  return String(rounded);
}

export function resizeLinkedPixels(
  currentWidth: number,
  currentHeight: number,
  changedAxis: 'width' | 'height',
  nextPixels: number,
  aspectLocked: boolean,
): { width: number; height: number } {
  const safeNext = Math.max(1, Math.round(nextPixels));
  const safeWidth = Math.max(1, Math.round(currentWidth));
  const safeHeight = Math.max(1, Math.round(currentHeight));
  if (!aspectLocked) {
    return changedAxis === 'width'
      ? { width: safeNext, height: safeHeight }
      : { width: safeWidth, height: safeNext };
  }
  const aspect = safeWidth / safeHeight;
  if (changedAxis === 'width') {
    return { width: safeNext, height: Math.max(1, Math.round(safeNext / aspect)) };
  }
  return { width: Math.max(1, Math.round(safeNext * aspect)), height: safeNext };
}

export function formatFileSize(fileSizeBytes: number): string {
  const kilobytes = fileSizeBytes / 1024;
  const byteLabel = Math.round(fileSizeBytes).toLocaleString('en-US');
  return `${kilobytes.toFixed(1)} KB (${byteLabel} bytes)`;
}

export function backgroundChannels(hexColor: string): { red: number; green: number; blue: number } {
  const hex = hexColor.replace('#', '').trim();
  const normalized =
    hex.length === 3
      ? hex
          .split('')
          .map((channel) => channel + channel)
          .join('')
      : hex.padEnd(6, '0').slice(0, 6);
  return {
    red: Number.parseInt(normalized.slice(0, 2), 16) || 0,
    green: Number.parseInt(normalized.slice(2, 4), 16) || 0,
    blue: Number.parseInt(normalized.slice(4, 6), 16) || 0,
  };
}
