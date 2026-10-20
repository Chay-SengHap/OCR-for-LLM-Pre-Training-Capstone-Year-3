import { X } from 'lucide-react';

export default function Modal({ isOpen, onClose, title, subtitle, children, size = 'md' }) {
  if (!isOpen) return null;

  const sizeClass = size === 'wide' ? 'wide' : size === 'sm' ? 'sm' : '';

  return (
    <div className="db-modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`db-modal ${sizeClass}`}>
        <div className="db-modal-header">
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button className="db-btn-icon" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="db-modal-content">
          {children}
        </div>
      </div>
    </div>
  );
}
