import React, { useEffect } from 'react';
import {
  FaCircleCheck,
  FaCircleXmark,
  FaCircleExclamation,
  FaCircleInfo,
} from 'react-icons/fa6';

const CONFIG = {
  success: { Icon: FaCircleCheck },
  error:   { Icon: FaCircleXmark },
  warning: { Icon: FaCircleExclamation },
  confirm: { Icon: FaCircleExclamation },
  info:    { Icon: FaCircleInfo },
};

export default function ModalDialog({
  open,
  type,
  title,
  message,
  confirmLabel,
  cancelLabel,
  hideCancelButton,
  onConfirm,
  onCancel,
}) {
  const { Icon } = CONFIG[type] ?? CONFIG.info;

  // Fecha com Esc e trava o scroll do body enquanto aberto —
  // mesmo comportamento já adotado no Header off-canvas, por consistência.
  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = 'hidden';
    const handleEsc = (e) => { if (e.key === 'Escape') onCancel(); };
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.body.style.overflow = '';
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open, onCancel]);

  return (
    <div className={`modal-overlay ${open ? 'modal-overlay--open' : ''}`} onClick={onCancel}>
      <div
        className={`modal modal--${type} ${open ? 'modal--open' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        // Impede que cliques dentro do modal fechem o overlay
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal__icon-wrap">
          <Icon className="modal__icon" />
        </div>

        <div className="modal__body">
          {title && <h2 id="modal-title" className="modal__title">{title}</h2>}
          {message && <p className="modal__message">{message}</p>}
        </div>

        <div className="modal__actions">
          {!hideCancelButton && (
            <button type="button" className="modal__btn modal__btn--cancel" onClick={onCancel}>
              {cancelLabel}
            </button>
          )}
          <button
            type="button"
            className={`modal__btn modal__btn--confirm modal__btn--${type}`}
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
