export function readJpegOrientation(bytes: Uint8Array): number {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    return 1;
  }

  let offset = 2;
  while (offset + 4 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      return 1;
    }
    const marker = bytes[offset + 1] ?? 0;
    if (marker === 0xda || marker === 0xd9) {
      return 1;
    }
    const segmentLength = ((bytes[offset + 2] ?? 0) << 8) | (bytes[offset + 3] ?? 0);
    if (segmentLength < 2 || offset + 2 + segmentLength > bytes.length) {
      return 1;
    }
    if (marker === 0xe1) {
      const orientation = readOrientationFromExif(bytes, offset + 4, segmentLength - 2);
      if (orientation !== null) {
        return orientation;
      }
    }
    offset += 2 + segmentLength;
  }

  return 1;
}

function readOrientationFromExif(
  bytes: Uint8Array,
  start: number,
  length: number,
): number | null {
  if (length < 14) {
    return null;
  }
  const header = String.fromCharCode(
    bytes[start] ?? 0,
    bytes[start + 1] ?? 0,
    bytes[start + 2] ?? 0,
    bytes[start + 3] ?? 0,
  );
  if (header !== 'Exif') {
    return null;
  }

  const tiffStart = start + 6;
  const littleEndian = bytes[tiffStart] === 0x49 && bytes[tiffStart + 1] === 0x49;
  const bigEndian = bytes[tiffStart] === 0x4d && bytes[tiffStart + 1] === 0x4d;
  if (!littleEndian && !bigEndian) {
    return null;
  }

  const readUint16 = (position: number) =>
    littleEndian
      ? (bytes[position] ?? 0) | ((bytes[position + 1] ?? 0) << 8)
      : ((bytes[position] ?? 0) << 8) | (bytes[position + 1] ?? 0);
  const readUint32 = (position: number) =>
    littleEndian
      ? (bytes[position] ?? 0) |
        ((bytes[position + 1] ?? 0) << 8) |
        ((bytes[position + 2] ?? 0) << 16) |
        ((bytes[position + 3] ?? 0) << 24)
      : ((bytes[position] ?? 0) << 24) |
        ((bytes[position + 1] ?? 0) << 16) |
        ((bytes[position + 2] ?? 0) << 8) |
        (bytes[position + 3] ?? 0);

  if (readUint16(tiffStart + 2) !== 42) {
    return null;
  }

  const ifdOffset = readUint32(tiffStart + 4);
  const ifdStart = tiffStart + ifdOffset;
  if (ifdStart + 2 > start + length) {
    return null;
  }

  const entryCount = readUint16(ifdStart);
  for (let entryIndex = 0; entryIndex < entryCount; entryIndex += 1) {
    const entryStart = ifdStart + 2 + entryIndex * 12;
    if (entryStart + 12 > start + length) {
      return null;
    }
    if (readUint16(entryStart) === 0x0112) {
      const orientation = readUint16(entryStart + 8);
      return orientation >= 1 && orientation <= 8 ? orientation : 1;
    }
  }

  return null;
}

export function orientedSize(
  width: number,
  height: number,
  orientation: number,
): { width: number; height: number } {
  if (orientation >= 5 && orientation <= 8) {
    return { width: height, height: width };
  }
  return { width, height };
}
