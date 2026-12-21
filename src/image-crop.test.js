import { describe, test, expect } from 'vitest';
import {
  KINDS,
  MAX_BYTES,
  baseScale,
  checkImageFile,
  clampOffset,
  cropRect,
  placement,
  zoomOffset,
} from './image-crop';

// A 1200 × 800 photo in a 300 × 300 avatar frame: it covers the frame at scale 300/800 = 0.375.
const view = { imgW: 1200, imgH: 800, frameW: 300, frameH: 300, zoom: 1 };

describe('checkImageFile', () => {
  test('accepts JPG, PNG and WebP up to 5 MB', () => {
    for (const type of ['image/jpeg', 'image/png', 'image/webp'])
      expect(checkImageFile({ type, size: 1000 })).toBeNull();
    expect(checkImageFile({ type: 'image/png', size: MAX_BYTES })).toBeNull();
  });
  test('turns away other files, big files and empty files', () => {
    expect(checkImageFile({ type: 'application/pdf', size: 1000 })).toMatch(/JPG, PNG or WebP/);
    expect(checkImageFile({ type: 'image/svg+xml', size: 1000 })).toMatch(/JPG, PNG or WebP/);
    expect(checkImageFile({ type: 'image/jpeg', size: MAX_BYTES + 1 })).toMatch(/limit is 5 MB/);
    expect(checkImageFile({ type: 'image/jpeg', size: 0 })).toMatch(/empty/);
  });
});

describe('cropping', () => {
  test('the picture just covers the frame at zoom 1', () => {
    expect(baseScale(1200, 800, 300, 300)).toBe(0.375);
    expect(placement({ x: 0, y: 0 }, view)).toEqual({ left: -75, top: 0, width: 450, height: 300 });
  });

  test('centred crop takes the middle square of the photo', () => {
    expect(cropRect({ x: 0, y: 0 }, view)).toEqual({ sx: 200, sy: 0, sw: 800, sh: 800 });
  });

  test('moving is limited so no empty space shows', () => {
    // 450 wide in a 300 frame → 75 px of overhang each side; no vertical room at zoom 1.
    expect(clampOffset({ x: 500, y: 40 }, view)).toEqual({ x: 75, y: 0 });
    expect(clampOffset({ x: -500, y: -40 }, view)).toEqual({ x: -75, y: 0 });
    expect(cropRect({ x: 500, y: 0 }, view).sx).toBe(0);
    expect(cropRect({ x: -500, y: 0 }, view).sx).toBe(400);
  });

  test('zooming in shows a smaller part of the photo and allows more movement', () => {
    const z2 = { ...view, zoom: 2 };
    const r = cropRect({ x: 0, y: 0 }, z2);
    expect(r.sw).toBe(400);
    expect(r.sh).toBe(400);
    expect(clampOffset({ x: 1000, y: 1000 }, z2)).toEqual({ x: 300, y: 150 });
  });

  test('zooming keeps the same spot in the middle, then clamps when zooming out', () => {
    const v = { imgW: 1200, imgH: 800, frameW: 300, frameH: 300 };
    expect(zoomOffset({ x: 50, y: 20 }, 2, 4, v)).toEqual({ x: 100, y: 40 });
    expect(zoomOffset({ x: 300, y: 150 }, 2, 1, v)).toEqual({ x: 75, y: 0 });
  });

  test('a wide cover frame on a tall photo', () => {
    const cover = { imgW: 600, imgH: 900, frameW: 600, frameH: 200, zoom: 1 };
    expect(cropRect({ x: 0, y: 0 }, cover)).toEqual({ sx: 0, sy: 350, sw: 600, sh: 200 });
    expect(KINDS.cover.width / KINDS.cover.height).toBe(KINDS.cover.aspect);
  });
});
