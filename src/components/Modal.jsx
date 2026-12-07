import { useEffect } from 'react';
import { XIcon } from './Icons';

/**
 * Backdrop + dialog shell shared by the log form and the Top 4 picker. Esc or a backdrop click closes it.
 * `small`: a narrower dialog, for short messages and the profile photo editor.
 */
export function Modal({ onClose, labelledBy, children, small = false }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal${small ? ' modal--sm' : ''}`} role="dialog" aria-modal="true" aria-labelledby={labelledBy}>
        <button className="modal__close icon-btn" onClick={onClose} aria-label="Close">
          <XIcon />
        </button>
        {children}
      </div>
    </div>
  );
}
