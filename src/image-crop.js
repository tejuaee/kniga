// Picture cropping for the profile photo and the Patron cover, kept free of the DOM so it can be tested.
//
// The picture sits in a frame (the visible crop area). It is scaled so it always covers the frame
// (`baseScale`), then zoomed by the reader (1 = just covers it). `offset` moves its centre away from the
// frame's centre, in frame pixels, and is clamped so no empty space ever shows inside the frame.

export const MAX_BYTES = 5 * 1024 * 1024;
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/** What each picture is for: frame shape on screen and the size of the file that gets uploaded. */
export const KINDS = {
  avatar: { aspect: 1, width: 400, height: 400, round: true },
  cover: { aspect: 3, width: 1500, height: 500, round: false },
};

/**
 * Why a chosen file can't be used, or null if it can. The server checks again.
 * @param {{ type: string, size: number }} file
 */
export function checkImageFile(file) {
  if (!IMAGE_TYPES.includes(file.type)) return 'Choose a JPG, PNG or WebP picture.';
  if (file.size > MAX_BYTES) return `That picture is ${(file.size / 1024 / 1024).toFixed(1)} MB. The limit is 5 MB.`;
  if (file.size === 0) return 'That file is empty.';
  return null;
}

/**
 * The scale at which the picture just covers the frame.
 * @param {number} imgW @param {number} imgH @param {number} frameW @param {number} frameH
 */
export const baseScale = (imgW, imgH, frameW, frameH) => Math.max(frameW / imgW, frameH / imgH);

/**
 * Keeps the picture covering the frame: the centre can't move further than the overhang on each side.
 * @param {{ x: number, y: number }} offset
 * @param {{ imgW: number, imgH: number, frameW: number, frameH: number, zoom: number }} view
 */
export function clampOffset(offset, { imgW, imgH, frameW, frameH, zoom }) {
  const s = baseScale(imgW, imgH, frameW, frameH) * zoom;
  const maxX = Math.max(0, (imgW * s - frameW) / 2);
  const maxY = Math.max(0, (imgH * s - frameH) / 2);
  const clamp = (/** @type {number} */ v, /** @type {number} */ m) => Math.min(m, Math.max(-m, v)) || 0;
  return { x: clamp(offset.x, maxX), y: clamp(offset.y, maxY) };
}

/**
 * The part of the original picture that shows in the frame, in the picture's own pixels.
 * @param {{ x: number, y: number }} offset
 * @param {{ imgW: number, imgH: number, frameW: number, frameH: number, zoom: number }} view
 */
export function cropRect(offset, view) {
  const { imgW, imgH, frameW, frameH, zoom } = view;
  const { x, y } = clampOffset(offset, view);
  const s = baseScale(imgW, imgH, frameW, frameH) * zoom;
  const sw = frameW / s;
  const sh = frameH / s;
  const sx = (imgW * s) / 2 - frameW / 2 - x;
  const sy = (imgH * s) / 2 - frameH / 2 - y;
  return {
    sx: Math.min(imgW - sw, Math.max(0, sx / s)),
    sy: Math.min(imgH - sh, Math.max(0, sy / s)),
    sw,
    sh,
  };
}

/**
 * Where to draw the picture inside the frame (CSS pixels), for the on-screen editor.
 * @param {{ x: number, y: number }} offset
 * @param {{ imgW: number, imgH: number, frameW: number, frameH: number, zoom: number }} view
 */
export function placement(offset, view) {
  const { imgW, imgH, frameW, frameH, zoom } = view;
  const { x, y } = clampOffset(offset, view);
  const s = baseScale(imgW, imgH, frameW, frameH) * zoom;
  return {
    left: frameW / 2 + x - (imgW * s) / 2,
    top: frameH / 2 + y - (imgH * s) / 2,
    width: imgW * s,
    height: imgH * s,
  };
}

/**
 * Keeps the same spot under a fixed point (the frame's centre) while zooming, then clamps.
 * @param {{ x: number, y: number }} offset
 * @param {number} from  old zoom
 * @param {number} to    new zoom
 * @param {{ imgW: number, imgH: number, frameW: number, frameH: number }} view
 */
export function zoomOffset(offset, from, to, view) {
  const k = to / from;
  return clampOffset({ x: offset.x * k, y: offset.y * k }, { ...view, zoom: to });
}
