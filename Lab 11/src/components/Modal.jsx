import { useEffect } from 'react';

// Bootstrap's modal markup, opened and closed by React instead of bootstrap.js.
export default function Modal({ onClose, dialogClass = '', children }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  return (
    <>
      <div className="modal d-block" tabIndex="-1" role="dialog" aria-modal="true"
        onMouseDown={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
        <div className={`modal-dialog modal-dialog-centered ${dialogClass}`}>
          <div className="modal-content">{children}</div>
        </div>
      </div>
      <div className="modal-backdrop show" />
    </>
  );
}
