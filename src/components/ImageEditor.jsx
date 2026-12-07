import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { Modal } from './Modal';
import { CameraIcon } from './Icons';
import { KINDS, IMAGE_TYPES, checkImageFile, clampOffset, cropRect, placement, zoomOffset } from '../image-crop';

const MAX_ZOOM = 4;
const STEP = 12; // arrow keys move the picture this many pixels

const TEXT = {
  avatar: {
    title: 'Profile photo',
    hint: 'A square picture works best. It shows as a circle next to your name.',
    choose: 'Choose a photo',
  },
  cover: {
    title: 'Profile cover',
    hint: 'A wide picture across the top of your profile. 1500 × 500 or bigger looks sharpest.',
    choose: 'Choose a picture',
  },
};

/**
 * Pick, crop and preview a profile photo or Patron cover, then hand back a JPEG.
 * Drag (mouse or finger) or arrow keys move the picture, the slider / wheel / + and − keys zoom.
 *
 * @param {object} props
 * @param {'avatar' | 'cover'} props.kind
 * @param {{ username: string, avatarUrl?: string | null, coverUrl?: string | null }} props.user  for the preview
 * @param {(blob: Blob) => Promise<void>} props.onSave     uploads it; throw an Error to show its message
 * @param {(() => Promise<void>) | null} [props.onRemove]  shown when there is a picture to take away
 * @param {() => void} props.onClose
 */
export function ImageEditor({ kind, user, onSave, onRemove = null, onClose }) {
  const spec = KINDS[kind];
  const text = TEXT[kind];
  const titleId = useId();
  const inputRef = useRef(/** @type {HTMLInputElement | null} */ (null));
  const frameRef = useRef(/** @type {HTMLDivElement | null} */ (null));
  const imgRef = useRef(/** @type {HTMLImageElement | null} */ (null));
  const drag = useRef(/** @type {null | { x: number, y: number, ox: number, oy: number }} */ (null));

  const [src, setSrc] = useState(/** @type {string | null} */ (null));
  const [size, setSize] = useState({ imgW: 0, imgH: 0 });
  const [frame, setFrame] = useState({ frameW: 0, frameH: 0 });
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [error, setError] = useState(/** @type {string | null} */ (null));
  const [busy, setBusy] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [preview, setPreview] = useState(/** @type {string | null} */ (null));

  // Free the picture's memory when it's replaced or the dialog closes.
  useEffect(() => () => void (src && URL.revokeObjectURL(src)), [src]);

  // The frame is responsive: measure it, and again when the window changes size.
  useLayoutEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const measure = () => setFrame({ frameW: el.clientWidth, frameH: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [src]);

  const ready = Boolean(src && size.imgW && frame.frameW);
  const view = { ...size, ...frame, zoom };

  // Small previews of the result, redrawn (at most once a frame) as the crop changes.
  useEffect(() => {
    if (!ready || !imgRef.current) return;
    const id = requestAnimationFrame(() => {
      const canvas = render(imgRef.current, cropRect(offset, view), kind === 'avatar' ? 192 : 600, spec.aspect);
      setPreview(canvas.toDataURL('image/jpeg', 0.85));
    });
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, offset.x, offset.y, zoom, frame.frameW, frame.frameH]);

  const pick = (/** @type {File | undefined} */ file) => {
    if (!file) return;
    const problem = checkImageFile(file);
    setError(problem);
    if (problem) return;
    setSize({ imgW: 0, imgH: 0 });
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setPreview(null);
    setSrc(URL.createObjectURL(file));
  };

  const move = useCallback(
    (/** @type {number} */ x, /** @type {number} */ y) => setOffset(clampOffset({ x, y }, { ...size, ...frame, zoom })),
    [size, frame, zoom],
  );
  const zoomTo = (/** @type {number} */ z) => {
    const next = Math.min(MAX_ZOOM, Math.max(1, z));
    setOffset(zoomOffset(offset, zoom, next, { ...size, ...frame }));
    setZoom(next);
  };

  const onPointerDown = (/** @type {import('react').PointerEvent<HTMLDivElement>} */ e) => {
    if (!ready) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
    setDragging(true);
  };
  const onPointerMove = (/** @type {import('react').PointerEvent<HTMLDivElement>} */ e) => {
    const d = drag.current;
    if (d) move(d.ox + e.clientX - d.x, d.oy + e.clientY - d.y);
  };
  const onPointerUp = () => {
    drag.current = null;
    setDragging(false);
  };

  const onKeyDown = (/** @type {import('react').KeyboardEvent<HTMLDivElement>} */ e) => {
    if (!ready) return;
    const moves = { ArrowLeft: [STEP, 0], ArrowRight: [-STEP, 0], ArrowUp: [0, STEP], ArrowDown: [0, -STEP] };
    const m = moves[/** @type {keyof typeof moves} */ (e.key)];
    if (m) move(offset.x + m[0], offset.y + m[1]);
    else if (e.key === '+' || e.key === '=') zoomTo(zoom + 0.1);
    else if (e.key === '-') zoomTo(zoom - 0.1);
    else return;
    e.preventDefault();
  };

  // The wheel zooms instead of scrolling the page while the pointer is over the frame.
  useEffect(() => {
    const el = frameRef.current;
    if (!el || !ready) return;
    const onWheel = (/** @type {WheelEvent} */ e) => {
      e.preventDefault();
      zoomTo(zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  });

  const save = async () => {
    if (!ready || !imgRef.current) return;
    setBusy(true);
    setError(null);
    try {
      const canvas = render(imgRef.current, cropRect(offset, view), spec.width, spec.aspect);
      const blob = await new Promise((resolve, reject) =>
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('Could not prepare the picture.'))),
          'image/jpeg',
          0.88,
        ),
      );
      await onSave(/** @type {Blob} */ (blob));
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the picture.');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!onRemove) return;
    setBusy(true);
    setError(null);
    try {
      await onRemove();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not remove the picture.');
    } finally {
      setBusy(false);
    }
  };

  const at = ready ? placement(offset, view) : null;

  return (
    <Modal onClose={onClose} labelledBy={titleId} small={kind === 'avatar'}>
      <div className={`image-editor image-editor--${kind}`}>
        <div>
          <h2 id={titleId} className="serif-title">
            {text.title}
          </h2>
          <p className="muted small image-editor__hint">{text.hint}</p>
        </div>

        <input
          ref={inputRef}
          type="file"
          accept={IMAGE_TYPES.join(',')}
          className="visually-hidden"
          tabIndex={-1}
          onChange={(e) => {
            pick(e.target.files?.[0]);
            e.target.value = ''; // choosing the same file again still fires
          }}
        />

        {src ? (
          <div
            ref={frameRef}
            className={`crop-frame crop-frame--${kind}${dragging ? ' is-dragging' : ''}`}
            tabIndex={0}
            role="application"
            aria-label="Crop area. Drag or use the arrow keys to move the picture, plus and minus to zoom."
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onKeyDown={onKeyDown}
          >
            <img
              ref={imgRef}
              src={src}
              alt=""
              draggable={false}
              onLoad={(e) => setSize({ imgW: e.currentTarget.naturalWidth, imgH: e.currentTarget.naturalHeight })}
              onError={() => {
                setError("That file couldn't be opened as a picture.");
                setSrc(null);
              }}
              style={at ? { left: at.left, top: at.top, width: at.width, height: at.height } : { opacity: 0 }}
            />
            {spec.round && <span className="crop-frame__mask" aria-hidden="true" />}
          </div>
        ) : (
          <button
            type="button"
            className={`crop-drop crop-drop--${kind}${dragOver ? ' is-over' : ''}`}
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              pick(e.dataTransfer.files?.[0]);
            }}
          >
            <CameraIcon size={28} />
            <strong>{text.choose}</strong>
            <span className="muted small">or drop it here · JPG, PNG or WebP · up to 5 MB</span>
          </button>
        )}

        {src && (
          <div className="crop-zoom">
            <label htmlFor={`${titleId}-zoom`} className="mini-label">
              Zoom
            </label>
            <input
              id={`${titleId}-zoom`}
              type="range"
              min={1}
              max={MAX_ZOOM}
              step={0.01}
              value={zoom}
              disabled={!ready}
              onChange={(e) => zoomTo(Number(e.target.value))}
            />
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => inputRef.current?.click()}>
              Choose another
            </button>
          </div>
        )}

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        {preview && (
          <div className="image-preview" aria-label="Preview">
            <p className="mini-label">Preview</p>
            {kind === 'avatar' ? (
              <div className="image-preview__avatars">
                <img src={preview} alt="Your new profile photo, large" className="image-preview__avatar" />
                <span className="image-preview__line">
                  <img src={preview} alt="" className="image-preview__avatar image-preview__avatar--sm" />
                  <strong>{user.username}</strong>
                </span>
              </div>
            ) : (
              <div className="image-preview__profile">
                <img src={preview} alt="Your new profile cover" className="image-preview__cover" />
                <span className="image-preview__who">
                  <span className="image-preview__avatar image-preview__avatar--sm image-preview__avatar--ring">
                    {user.avatarUrl ? <img src={user.avatarUrl} alt="" /> : user.username[0].toUpperCase()}
                  </span>
                  <strong>{user.username}</strong>
                </span>
              </div>
            )}
          </div>
        )}

        <div className="image-editor__foot">
          {onRemove && (
            <button
              type="button"
              className="btn btn--ghost btn--sm image-editor__remove"
              onClick={remove}
              disabled={busy}
            >
              Remove current
            </button>
          )}
          <button type="button" className="btn btn--ghost btn--sm" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="button" className="btn btn--primary btn--sm" onClick={save} disabled={!ready || busy}>
            {busy ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
    </Modal>
  );
}

/**
 * Draws the cropped part of `img` onto a new canvas `width` wide.
 * @param {HTMLImageElement} img
 * @param {{ sx: number, sy: number, sw: number, sh: number }} rect
 * @param {number} width
 * @param {number} aspect  width / height
 */
function render(img, rect, width, aspect) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = Math.round(width / aspect);
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = '#fffdf8'; // transparent PNGs get the page colour, not black
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, rect.sx, rect.sy, rect.sw, rect.sh, 0, 0, canvas.width, canvas.height);
  }
  return canvas;
}
