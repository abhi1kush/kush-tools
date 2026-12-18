export type CropRectangle = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type CropHandle =
  | 'move'
  | 'north'
  | 'south'
  | 'east'
  | 'west'
  | 'north-east'
  | 'north-west'
  | 'south-east'
  | 'south-west';

export type FittedImageRect = {
  offsetX: number;
  offsetY: number;
  renderedWidth: number;
  renderedHeight: number;
};

export type TransformStep = 'rotate-cw' | 'rotate-ccw' | 'flip-horizontal' | 'flip-vertical';

export function clamp(value: number, minimum: number, maximum: number): number {
  if (maximum < minimum) {
    return minimum;
  }
  return Math.min(maximum, Math.max(minimum, value));
}

export function largestCropWithAspect(
  imageWidth: number,
  imageHeight: number,
  aspectWidthOverHeight: number | null,
): CropRectangle {
  if (imageWidth < 1 || imageHeight < 1) {
    return { x: 0, y: 0, width: Math.max(imageWidth, 0), height: Math.max(imageHeight, 0) };
  }
  if (
    aspectWidthOverHeight == null ||
    !Number.isFinite(aspectWidthOverHeight) ||
    aspectWidthOverHeight <= 0
  ) {
    return { x: 0, y: 0, width: imageWidth, height: imageHeight };
  }

  const imageAspect = imageWidth / imageHeight;
  let width: number;
  let height: number;
  if (imageAspect > aspectWidthOverHeight) {
    height = imageHeight;
    width = imageHeight * aspectWidthOverHeight;
  } else {
    width = imageWidth;
    height = imageWidth / aspectWidthOverHeight;
  }

  width = Math.min(imageWidth, Math.max(1, width));
  height = Math.min(imageHeight, Math.max(1, height));
  return {
    x: (imageWidth - width) / 2,
    y: (imageHeight - height) / 2,
    width,
    height,
  };
}

export function snapCrop(
  crop: CropRectangle,
  imageWidth: number,
  imageHeight: number,
): CropRectangle {
  const width = clamp(Math.round(crop.width), 1, imageWidth);
  const height = clamp(Math.round(crop.height), 1, imageHeight);
  return {
    x: clamp(Math.round(crop.x), 0, imageWidth - width),
    y: clamp(Math.round(crop.y), 0, imageHeight - height),
    width,
    height,
  };
}

export function cropMatchingAspect(
  crop: CropRectangle,
  aspectWidthOverHeight: number,
  imageWidth: number,
  imageHeight: number,
): CropRectangle {
  let width = Math.max(1, crop.width);
  let height = Math.max(1, crop.height);
  if (width / height > aspectWidthOverHeight) {
    width = height * aspectWidthOverHeight;
  } else {
    height = width / aspectWidthOverHeight;
  }
  width = Math.min(imageWidth, Math.max(1, width));
  height = Math.min(imageHeight, Math.max(1, height));
  if (width / height > aspectWidthOverHeight) {
    width = Math.min(width, height * aspectWidthOverHeight);
  } else {
    height = Math.min(height, width / aspectWidthOverHeight);
  }
  const centerX = crop.x + crop.width / 2;
  const centerY = crop.y + crop.height / 2;
  const x = clamp(centerX - width / 2, 0, Math.max(0, imageWidth - width));
  const y = clamp(centerY - height / 2, 0, Math.max(0, imageHeight - height));
  return { x, y, width, height };
}

function isCornerHandle(handle: CropHandle): boolean {
  return (
    handle === 'north-east' ||
    handle === 'north-west' ||
    handle === 'south-east' ||
    handle === 'south-west'
  );
}

export function applyCropDrag(options: {
  startCrop: CropRectangle;
  handle: CropHandle;
  deltaX: number;
  deltaY: number;
  imageWidth: number;
  imageHeight: number;
  aspectRatio: number | null;
}): CropRectangle {
  const { startCrop, handle, deltaX, deltaY, imageWidth, imageHeight, aspectRatio } = options;

  if (handle === 'move') {
    return {
      x: clamp(startCrop.x + deltaX, 0, Math.max(0, imageWidth - startCrop.width)),
      y: clamp(startCrop.y + deltaY, 0, Math.max(0, imageHeight - startCrop.height)),
      width: startCrop.width,
      height: startCrop.height,
    };
  }

  const left = startCrop.x;
  const top = startCrop.y;
  const right = startCrop.x + startCrop.width;
  const bottom = startCrop.y + startCrop.height;

  if (aspectRatio == null || !Number.isFinite(aspectRatio) || aspectRatio <= 0) {
    let nextLeft = left;
    let nextRight = right;
    let nextTop = top;
    let nextBottom = bottom;
    if (handle.includes('west')) {
      nextLeft = clamp(left + deltaX, 0, right - 1);
    }
    if (handle.includes('east')) {
      nextRight = clamp(right + deltaX, left + 1, imageWidth);
    }
    if (handle.includes('north')) {
      nextTop = clamp(top + deltaY, 0, bottom - 1);
    }
    if (handle.includes('south')) {
      nextBottom = clamp(bottom + deltaY, top + 1, imageHeight);
    }
    return {
      x: nextLeft,
      y: nextTop,
      width: Math.max(1, nextRight - nextLeft),
      height: Math.max(1, nextBottom - nextTop),
    };
  }

  if (isCornerHandle(handle)) {
    const growRight = handle.endsWith('east');
    const growDown = handle.startsWith('south');
    const fixedX = growRight ? left : right;
    const fixedY = growDown ? top : bottom;
    const pointerX = clamp((growRight ? right : left) + deltaX, 0, imageWidth);
    const pointerY = clamp((growDown ? bottom : top) + deltaY, 0, imageHeight);
    const roomWidth = Math.max(1, growRight ? imageWidth - fixedX : fixedX);
    const roomHeight = Math.max(1, growDown ? imageHeight - fixedY : fixedY);
    let width = Math.min(Math.max(1, Math.abs(pointerX - fixedX)), roomWidth);
    let height = Math.min(Math.max(1, Math.abs(pointerY - fixedY)), roomHeight);
    if (width / height > aspectRatio) {
      width = height * aspectRatio;
    } else {
      height = width / aspectRatio;
    }
    width = Math.max(1, Math.min(width, roomWidth));
    height = Math.max(1, Math.min(height, roomHeight));
    return {
      x: growRight ? fixedX : fixedX - width,
      y: growDown ? fixedY : fixedY - height,
      width,
      height,
    };
  }

  const centerX = (left + right) / 2;
  const centerY = (top + bottom) / 2;

  if (handle === 'east' || handle === 'west') {
    const fixedX = handle === 'east' ? left : right;
    const pointerX = clamp((handle === 'east' ? right : left) + deltaX, 0, imageWidth);
    const roomWidth = Math.max(1, handle === 'east' ? imageWidth - fixedX : fixedX);
    let width = Math.min(Math.max(1, Math.abs(pointerX - fixedX)), roomWidth);
    let height = width / aspectRatio;
    const roomHeight = Math.max(1, Math.min(centerY, imageHeight - centerY) * 2);
    if (height > roomHeight) {
      height = roomHeight;
      width = Math.min(roomWidth, height * aspectRatio);
      height = width / aspectRatio;
    }
    const y = clamp(centerY - height / 2, 0, Math.max(0, imageHeight - height));
    return {
      x: handle === 'east' ? fixedX : fixedX - width,
      y,
      width,
      height,
    };
  }

  const fixedY = handle === 'south' ? top : bottom;
  const pointerY = clamp((handle === 'south' ? bottom : top) + deltaY, 0, imageHeight);
  const roomHeight = Math.max(1, handle === 'south' ? imageHeight - fixedY : fixedY);
  let height = Math.min(Math.max(1, Math.abs(pointerY - fixedY)), roomHeight);
  let width = height * aspectRatio;
  const roomWidth = Math.max(1, Math.min(centerX, imageWidth - centerX) * 2);
  if (width > roomWidth) {
    width = roomWidth;
    height = Math.min(roomHeight, width / aspectRatio);
    width = height * aspectRatio;
  }
  const x = clamp(centerX - width / 2, 0, Math.max(0, imageWidth - width));
  return {
    x,
    y: handle === 'south' ? fixedY : fixedY - height,
    width,
    height,
  };
}

export function rotateCropClockwise(
  crop: CropRectangle,
  imageWidth: number,
  imageHeight: number,
): { crop: CropRectangle; imageWidth: number; imageHeight: number } {
  return {
    imageWidth: imageHeight,
    imageHeight: imageWidth,
    crop: {
      x: imageHeight - (crop.y + crop.height),
      y: crop.x,
      width: crop.height,
      height: crop.width,
    },
  };
}

export function rotateCropCounterClockwise(
  crop: CropRectangle,
  imageWidth: number,
  imageHeight: number,
): { crop: CropRectangle; imageWidth: number; imageHeight: number } {
  return {
    imageWidth: imageHeight,
    imageHeight: imageWidth,
    crop: {
      x: crop.y,
      y: imageWidth - (crop.x + crop.width),
      width: crop.height,
      height: crop.width,
    },
  };
}

export function flipCropHorizontal(crop: CropRectangle, imageWidth: number): CropRectangle {
  return {
    ...crop,
    x: imageWidth - (crop.x + crop.width),
  };
}

export function flipCropVertical(crop: CropRectangle, imageHeight: number): CropRectangle {
  return {
    ...crop,
    y: imageHeight - (crop.y + crop.height),
  };
}

export function fitImageInsideContainer(
  containerWidth: number,
  containerHeight: number,
  imageWidth: number,
  imageHeight: number,
): FittedImageRect {
  if (containerWidth <= 0 || containerHeight <= 0 || imageWidth <= 0 || imageHeight <= 0) {
    return { offsetX: 0, offsetY: 0, renderedWidth: 0, renderedHeight: 0 };
  }
  const scale = Math.min(containerWidth / imageWidth, containerHeight / imageHeight);
  const renderedWidth = imageWidth * scale;
  const renderedHeight = imageHeight * scale;
  return {
    offsetX: (containerWidth - renderedWidth) / 2,
    offsetY: (containerHeight - renderedHeight) / 2,
    renderedWidth,
    renderedHeight,
  };
}
