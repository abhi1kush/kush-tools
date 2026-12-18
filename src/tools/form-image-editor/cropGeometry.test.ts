import { describe, expect, it } from 'vitest';
import {
  applyCropDrag,
  cropMatchingAspect,
  fitImageInsideContainer,
  flipCropHorizontal,
  flipCropVertical,
  largestCropWithAspect,
  rotateCropClockwise,
  rotateCropCounterClockwise,
  snapCrop,
} from './cropGeometry';

describe('crop and resize geometry', () => {
  it('fits the largest centered crop for a preset aspect ratio', () => {
    const crop = largestCropWithAspect(1000, 500, 200 / 230);
    expect(crop.height).toBe(500);
    expect(crop.width).toBeCloseTo(500 * (200 / 230), 5);
    expect(crop.x).toBeCloseTo((1000 - crop.width) / 2, 5);
    expect(crop.y).toBe(0);

    const full = largestCropWithAspect(640, 480, null);
    expect(full).toEqual({ x: 0, y: 0, width: 640, height: 480 });
  });

  it('moves and resizes the crop inside the image', () => {
    const start = { x: 40, y: 30, width: 100, height: 80 };
    expect(
      applyCropDrag({
        startCrop: start,
        handle: 'move',
        deltaX: 500,
        deltaY: -40,
        imageWidth: 200,
        imageHeight: 150,
        aspectRatio: null,
      }),
    ).toEqual({ x: 100, y: 0, width: 100, height: 80 });

    expect(
      applyCropDrag({
        startCrop: start,
        handle: 'east',
        deltaX: 20,
        deltaY: 0,
        imageWidth: 200,
        imageHeight: 150,
        aspectRatio: null,
      }),
    ).toEqual({ x: 40, y: 30, width: 120, height: 80 });
  });

  it('keeps a locked aspect ratio while dragging a corner', () => {
    const resized = applyCropDrag({
      startCrop: { x: 10, y: 20, width: 100, height: 50 },
      handle: 'south-east',
      deltaX: 40,
      deltaY: 10,
      imageWidth: 400,
      imageHeight: 300,
      aspectRatio: 2,
    });
    expect(resized.x).toBe(10);
    expect(resized.y).toBe(20);
    expect(resized.width / resized.height).toBeCloseTo(2, 5);
    expect(resized.width).toBeGreaterThan(100);
  });

  it('snaps and recenters a crop onto an aspect ratio', () => {
    const snapped = snapCrop({ x: 1.4, y: 2.6, width: 10.2, height: 8.8 }, 30, 20);
    expect(snapped).toEqual({ x: 1, y: 3, width: 10, height: 9 });

    const matched = cropMatchingAspect({ x: 0, y: 0, width: 100, height: 100 }, 2, 200, 200);
    expect(matched.width / matched.height).toBeCloseTo(2, 5);
    expect(matched.width).toBeLessThanOrEqual(100);
  });

  it('rotates and flips the crop with the image', () => {
    const crop = { x: 1, y: 0, width: 2, height: 2 };
    const clockwise = rotateCropClockwise(crop, 4, 2);
    expect(clockwise.imageWidth).toBe(2);
    expect(clockwise.imageHeight).toBe(4);
    expect(clockwise.crop).toEqual({ x: 0, y: 1, width: 2, height: 2 });

    const counter = rotateCropCounterClockwise({ x: 0, y: 0, width: 1, height: 1 }, 2, 2);
    expect(counter.crop).toEqual({ x: 0, y: 1, width: 1, height: 1 });

    expect(flipCropHorizontal({ x: 1, y: 2, width: 3, height: 4 }, 10)).toEqual({
      x: 6,
      y: 2,
      width: 3,
      height: 4,
    });
    expect(flipCropVertical({ x: 1, y: 2, width: 3, height: 4 }, 10)).toEqual({
      x: 1,
      y: 4,
      width: 3,
      height: 4,
    });
  });

  it('letterboxes the image inside the stage the same way object-fit contain does', () => {
    const fitted = fitImageInsideContainer(200, 100, 100, 100);
    expect(fitted.renderedWidth).toBe(100);
    expect(fitted.renderedHeight).toBe(100);
    expect(fitted.offsetX).toBe(50);
    expect(fitted.offsetY).toBe(0);
  });
});
